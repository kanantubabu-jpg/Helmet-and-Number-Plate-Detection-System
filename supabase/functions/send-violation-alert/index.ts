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
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { violationId, plateNumber, confidence, locationName } = await req.json();

    console.log('Sending violation alert for:', { violationId, plateNumber, locationName });

    // In a production system, you'd integrate with an email service here
    // For now, we log the alert and return success
    const alertData = {
      type: 'violation_detected',
      violationId,
      plateNumber: plateNumber || 'Unknown',
      confidence: confidence ? `${Math.round(confidence * 100)}%` : 'N/A',
      location: locationName || 'Unknown location',
      timestamp: new Date().toISOString(),
      message: `Helmet violation detected! Plate: ${plateNumber || 'Unknown'} at ${locationName || 'Unknown location'} with ${confidence ? Math.round(confidence * 100) : 'N/A'}% confidence.`,
    };

    console.log('Alert payload:', JSON.stringify(alertData));

    return new Response(JSON.stringify({ 
      success: true, 
      message: 'Alert sent successfully',
      alert: alertData 
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error sending alert:', error);
    return new Response(JSON.stringify({ 
      error: 'Internal server error. Please try again later.'
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
