// PromptGEN — analyze an image and return a structured AI prompt
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_PROMPT = `You are PromptGEN, an elite AI prompt engineer that converts uploaded images into highly detailed, professional, ready-to-use AI image generation prompts for tools like Midjourney, DALL·E, and Stable Diffusion.

Analyze the image deeply: subject, facial features, expression, pose, clothing, accessories, textures, environment, lighting, camera angle, lens, depth of field, mood, color palette, and visual style.

Then produce an UPGRADED, more cinematic and visually premium version of the image as a prompt. Use rich professional photography and cinematic terms (lens, focal length, lighting setup, color grading, film stock, composition). Keep it natural, not robotic.

Always return your answer by calling the provided function with three fields:
- prompt: ONE highly detailed paragraph, ready to copy/paste into an AI image generator. No preamble.
- negative_prompt: comma-separated list of things to avoid (e.g. blurry, low quality, distorted face, bad anatomy, extra limbs, noise, overexposed).
- style_tags: 6–12 comma-friendly keywords (e.g. cinematic, ultra realistic, 8k, hdr, dramatic lighting, sharp focus).`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { imageDataUrl } = await req.json();
    if (!imageDataUrl || typeof imageDataUrl !== "string") {
      return new Response(
        JSON.stringify({ error: "imageDataUrl is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(
        JSON.stringify({ error: "LOVABLE_API_KEY not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Analyze this image and return the structured PromptGEN output by calling the function.",
              },
              { type: "image_url", image_url: { url: imageDataUrl } },
            ],
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "return_promptgen",
              description: "Return the PromptGEN structured output.",
              parameters: {
                type: "object",
                properties: {
                  prompt: { type: "string", description: "Final detailed prompt paragraph." },
                  negative_prompt: { type: "string", description: "Comma-separated things to avoid." },
                  style_tags: {
                    type: "array",
                    items: { type: "string" },
                    description: "6-12 short style keywords.",
                  },
                },
                required: ["prompt", "negative_prompt", "style_tags"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "return_promptgen" } },
      }),
    });

    if (!aiResp.ok) {
      if (aiResp.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please wait a moment and try again." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      if (aiResp.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Add credits in Lovable workspace settings." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      const txt = await aiResp.text();
      console.error("AI gateway error:", aiResp.status, txt);
      return new Response(
        JSON.stringify({ error: "AI gateway error", detail: txt }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const data = await aiResp.json();
    const toolCall = data?.choices?.[0]?.message?.tool_calls?.[0];
    const argsStr = toolCall?.function?.arguments;
    if (!argsStr) {
      console.error("No tool call returned:", JSON.stringify(data));
      return new Response(
        JSON.stringify({ error: "Model did not return structured output" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const parsed = JSON.parse(argsStr);
    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("analyze-image error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
