// Supabase Edge Function: recognize-mahjong
// Deploy with: supabase functions deploy recognize-mahjong
// Set secret:  supabase secrets set GEMINI_API_KEY=your_key_here

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) {
      return new Response(JSON.stringify({ error: 'GEMINI_API_KEY not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { imageBase64, mimeType = 'image/jpeg', rule = 'riichi' } = await req.json();
    if (!imageBase64) {
      return new Response(JSON.stringify({ error: 'imageBase64 is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const prompt = [
      `You are a Mahjong tile vision recognizer for rule set "${rule}".`,
      `Read the player's closed hand, open melds (chi/pon/open_kong/closed_kong), and flower tiles from the image.`,
      `Use standard tile notation: 1m-9m (Characters), 1p-9p (Dots), 1s-9s (Bamboo), 1z=East, 2z=South, 3z=West, 4z=North, 5z=White, 6z=Green, 7z=Red.`,
      `Return ONLY strict JSON with shape:`,
      `{"tiles":["1m","2m"],"melds":[{"type":"pon","tiles":["5z","5z","5z"]}],"flowers":0}`,
    ].join('\n');

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inlineData: { mimeType, data: imageBase64 } },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    const payload = await geminiRes.json();
    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
    const parsed = JSON.parse(rawText);

    return new Response(
      JSON.stringify({
        tiles: Array.isArray(parsed.tiles) ? parsed.tiles : [],
        melds: Array.isArray(parsed.melds) ? parsed.melds : [],
        flowers: typeof parsed.flowers === 'number' ? parsed.flowers : 0,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
