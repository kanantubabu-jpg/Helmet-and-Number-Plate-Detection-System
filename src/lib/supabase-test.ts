import { defaultLocalStrategy } from '@/strategies/LocalDataStrategy';

export async function testLocalStrategyConnection() {
  console.log('Testing local client-side strategy initialization...');
  try {
    const locations = await defaultLocalStrategy.getLocations();
    const violations = await defaultLocalStrategy.getViolations();
    console.log('✅ Local Strategy initialized successfully.');
    console.log(`Available locations: ${locations.length}, Total violations: ${violations.length}`);
    return { success: true, locationsCount: locations.length, violationsCount: violations.length };
  } catch (error) {
    console.error('❌ Local Strategy test failed:', error);
    return { success: false, error };
  }
}
