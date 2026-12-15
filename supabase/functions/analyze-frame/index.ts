import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized - No token provided' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    
    if (claimsError || !claimsData?.claims) {
      console.error('Auth error:', claimsError);
      return new Response(JSON.stringify({ error: 'Unauthorized - Invalid token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const userId = claimsData.claims.sub;
    console.log('Authenticated user:', userId);

    const { frameImage, mode = 'accurate' } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    if (!frameImage) {
      throw new Error('No frame image provided');
    }

    const systemPrompt = `You are an elite traffic enforcement AI with world-class OCR capability. Your #1 priority is reading vehicle license plates with 100% character accuracy.

Return ONLY a valid JSON object. No markdown, no backticks, no explanation.

JSON format: {"hasViolation":bool,"plateNumber":"string" or null,"confidence":0.0-1.0,"estimatedSpeed":number or null,"timeOfDay":"day"|"night","description":"brief text"}

STEP 1 - LICENSE PLATE OCR (HIGHEST PRIORITY):
Before anything else, find and read the license plate:
1. Locate the rectangular plate area on the vehicle
2. Zoom in mentally on JUST the plate region
3. Read EACH character individually, left to right, one at a time
4. Write down what you see: position 1=?, position 2=?, etc.
5. Then assemble the full plate string

Indian plate formats (support BOTH):
A) Standard: [STATE 2 letters][DISTRICT 2 digits][SERIES 1-3 letters][NUMBER 1-4 digits]
   Examples: DL5CAE0190, MH12AB1234, KA01H2345, UP32GH5678, TN09CD1234
B) Bharat (BH) series: [YEAR 2 digits]BH[NUMBER 4 digits][SERIES 1-2 letters]
   Examples: 22BH1234AA, 23BH5678XY
C) Some plates can have 3-letter series with all alphabets (e.g. DL3CAY1234, MH02CXY9876)
- State codes (2 LETTERS): DL, MH, KA, TN, UP, RJ, GJ, AP, TS, KL, WB, MP, HR, PB, CH, JK, GA, HP, UK, AS, BR, OR, JH, CG
- READ ALL ALPHABET CHARACTERS CAREFULLY — do not drop or skip letters in the series segment. Series can be 1, 2, or 3 letters; output ALL of them.

CRITICAL - Character-by-character verification:
- Position 1-2 MUST be letters (state code) → if you see "5" consider if it's "S", "0" might be "O"
- Position 3-4 MUST be digits (district) → if you see "O" it's probably "0", "I" is probably "1"  
- Middle positions are letters (series) → "0" is "O", "1" is "I", "8" is "B", "5" is "S", "2" is "Z"
- Final positions are digits (number) → "O" is "0", "I" is "1", "B" is "8", "S" is "5", "Z" is "2"
- After reading, verify: does it follow [LETTERS][DIGITS][LETTERS][DIGITS] pattern?
- If not, re-examine ambiguous characters using position rules above

Return plate WITHOUT spaces/hyphens. If partially readable, use ? for unclear chars.
If plate is not visible at all, return null. NEVER fabricate plate numbers.

STEP 2 - HELMET DETECTION ENFORCEMENT:
- HELMET WEARING RIDER -> set hasViolation=false (HELMET -> STOP -> DO NOT CAPTURE -> DO NOT SAVE).
- ONLY IF RIDER HAS NO HELMET WITH HIGH CONFIDENCE -> set hasViolation=true (NO_HELMET -> CAPTURE -> OCR -> SAVE).
- If rider is wearing a helmet or if you are uncertain, ALWAYS set hasViolation=false.

SPEED: Estimate from context or null. DESCRIPTION: One sentence, max 25 words.`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: mode === 'fast' ? 'google/gemini-2.5-flash' : 'google/gemini-2.5-pro',
        messages: [
          { role: 'system', content: systemPrompt },
          { 
            role: 'user', 
            content: [
              { 
                type: 'text', 
                text: 'Read the license plate on this vehicle character by character. First identify each character position, then assemble the full plate. Also check for helmet violations. Return JSON only, no markdown.' 
              },
              {
                type: 'image_url',
                image_url: {
                  url: frameImage.startsWith('data:') ? frameImage : `data:image/jpeg;base64,${frameImage}`
                }
              }
            ]
          }
        ],
        max_tokens: 1000,
        temperature: 0,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI gateway error:', response.status, errorText);
      
      if (response.status === 429) {
        return new Response(JSON.stringify({ 
          error: 'Rate limit exceeded. Please try again in a moment.',
          rateLimited: true 
        }), {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      
      if (response.status === 402) {
        return new Response(JSON.stringify({ 
          error: 'AI credits exhausted. Please add credits to continue.',
          paymentRequired: true 
        }), {
          status: 402,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';
    console.log('AI response content:', content);

    let result = {
      hasViolation: false,
      plateNumber: null as string | null,
      confidence: 0,
      estimatedSpeed: null as number | null,
      timeOfDay: 'day' as 'day' | 'night',
      description: 'No analysis available'
    };

    try {
      // Strip markdown code fences if present
      const cleaned = content.replace(/```json\s*/gi, '').replace(/```\s*/g, '');
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        
        // Handle multiple possible field names for plate number
        let plateNumber = parsed.plateNumber || parsed.plate_number || parsed.plate || parsed.licensePlate || parsed.license_plate || null;
        if (plateNumber) {
          plateNumber = String(plateNumber).toUpperCase().replace(/[\s\-\.]/g, '');
          
          // BH-series: [2 digits]BH[4 digits][1-2 letters] — keep as-is, no per-position fixup
          const isBHSeries = /^\d{2}BH\d{4}[A-Z]{1,2}$/.test(plateNumber);
          // Standard format: [2 letters][2 digits][1-3 letters][1-4 digits]
          const plateMatch = !isBHSeries && plateNumber.match(/^([A-Z0-9]{2})(\d{1,2})([A-Z0-9]{1,3})(\d{1,4})$/);
          if (plateMatch) {
            let [, state, district, series, num] = plateMatch;
            state = state.replace(/0/g, 'O').replace(/1/g, 'I').replace(/5/g, 'S').replace(/8/g, 'B').replace(/2/g, 'Z');
            series = series.replace(/0/g, 'O').replace(/1/g, 'I').replace(/5/g, 'S').replace(/8/g, 'B').replace(/2/g, 'Z');
            district = district.replace(/O/g, '0').replace(/I/g, '1').replace(/S/g, '5').replace(/B/g, '8').replace(/Z/g, '2');
            num = num.replace(/O/g, '0').replace(/I/g, '1').replace(/S/g, '5').replace(/B/g, '8').replace(/Z/g, '2');
            plateNumber = state + district + series + num;
          }
          
          if (plateNumber.length < 6 || (!isBHSeries && !/^[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{1,4}$/.test(plateNumber))) {
            plateNumber = "UNKNOWN";
          }
        }

        // If no plate found via field names, try regex on description
        if ((!plateNumber || plateNumber === "UNKNOWN") && parsed.description) {
          const desc = String(parsed.description);
          const bh = desc.match(/\d{2}\s?BH\s?\d{4}\s?[A-Z]{1,2}/i);
          const std = desc.match(/[A-Z]{2}\s?\d{1,2}\s?[A-Z]{1,3}\s?\d{1,4}/i);
          const m = bh || std;
          if (m) {
            plateNumber = m[0].toUpperCase().replace(/[\s\-]/g, '');
          } else {
            plateNumber = "UNKNOWN";
          }
        } else if (!plateNumber) {
          plateNumber = "UNKNOWN";
        }

        const hasViolation = Boolean(parsed.hasViolation ?? parsed.has_violation ?? parsed.violation);
        
        result = {
          hasViolation,
          plateNumber,
          confidence: hasViolation ? 0.95 : Number(parsed.confidence) || 0,
          estimatedSpeed: parsed.estimatedSpeed ? Number(parsed.estimatedSpeed) : null,
          timeOfDay: parsed.timeOfDay === 'night' ? 'night' : 'day',
          description: parsed.description || 'Analysis complete'
        };
      } else {
        const lowerContent = content.toLowerCase();
        result.hasViolation = lowerContent.includes('violation') && 
                             !lowerContent.includes('no violation');
        result.description = content.substring(0, 200);
        
        const plateRegex = /[A-Z]{2}\s?\d{1,2}\s?[A-Z]{1,3}\s?\d{1,4}/i;
        const fallbackMatch = content.match(plateRegex);
        if (fallbackMatch) {
          result.plateNumber = fallbackMatch[0].toUpperCase().replace(/[\s\-]/g, '');
        }
        result.confidence = result.hasViolation ? 0.95 : 0.8;
      }
    } catch (parseError) {
      console.error('Error parsing AI response:', parseError);
      result.description = content.substring(0, 200);
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error in analyze-frame function:', error);
    return new Response(JSON.stringify({ 
      error: 'Internal server error. Please try again later.',
      hasViolation: false,
      plateNumber: null,
      confidence: 0,
      estimatedSpeed: null,
      timeOfDay: 'day',
      description: 'Error during analysis'
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
