import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Authentication check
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

    const { frameImage } = await req.json();
    const PYTHON_ML_API_URL = Deno.env.get('PYTHON_ML_API_URL');
    
    if (!PYTHON_ML_API_URL) {
      console.error('PYTHON_ML_API_URL is not configured');
      throw new Error('Python ML API URL is not configured. Please add the PYTHON_ML_API_URL secret.');
    }

    if (!frameImage) {
      throw new Error('No frame image provided');
    }

    console.log('Sending frame to Python ML API for helmet detection...');

    const response = await fetch(PYTHON_ML_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        image: frameImage,
        detect_types: ['helmet', 'number_plate']
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Python ML API error:', response.status, errorText);
      throw new Error(`Python ML API error: ${response.status}`);
    }

    const mlResult = await response.json();
    console.log('Python ML API response:', JSON.stringify(mlResult).substring(0, 200));

    const violations = Array.isArray(mlResult.violations) ? mlResult.violations : [];
    const primary = mlResult.hasViolation !== undefined || mlResult.plateNumber !== undefined
      ? mlResult
      : violations.find((v: any) => v.type === 'helmet' || v.hasViolation || v.has_violation) || violations[0] || mlResult;

    const result = {
      hasViolation: Boolean(
        primary.hasViolation ??
        primary.has_violation ??
        primary.violation_detected ??
        mlResult.hasViolation ??
        false
      ),
      plateNumber: primary.plateNumber ?? primary.plate_number ?? primary.license_plate ?? mlResult.plateNumber ?? mlResult.plate_number ?? null,
      confidence: Number(
        primary.confidence ??
        primary.confidence_score ??
        mlResult.confidence ??
        mlResult.confidence_score ??
        0
      ),
      description: primary.description ?? primary.message ?? mlResult.description ?? 'Detection complete',
      boundingBoxes: primary.boundingBoxes ?? primary.bounding_boxes ?? mlResult.boundingBoxes ?? mlResult.bounding_boxes ?? []
    };

    console.log('Returning result:', result);

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error in python-ml-detect function:', error);
    return new Response(JSON.stringify({ 
      error: 'Internal server error. Please try again later.',
      hasViolation: false,
      plateNumber: null,
      confidence: 0,
      description: 'Error during ML detection'
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
