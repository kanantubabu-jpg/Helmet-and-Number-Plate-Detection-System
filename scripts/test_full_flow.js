const fs = require('fs');
const path = require('path');
const fetch = require('node-fetch');

// Requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY env vars
async function run() {
  const url = process.env.SUPABASE_URL + '/functions/v1/analyze-frame';
  const token = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !token) {
    console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in environment');
    process.exit(1);
  }

  const samplePath = process.argv[2] || path.join(__dirname, 'sample.jpg');
  if (!fs.existsSync(samplePath)) {
    console.error('Provide sample image at', samplePath);
    process.exit(1);
  }

  const imgData = fs.readFileSync(samplePath).toString('base64');
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ frameImage: imgData, detectTypes: ['helmet','number_plate','triple_riding','phone','red_light','wrong_lane','seatbelt'] })
  });
  const data = await res.json();
  console.log('analyze-frame result', data);
}

run().catch(console.error);
