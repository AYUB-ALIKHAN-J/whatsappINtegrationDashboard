console.log('Starting test...');

try {
  console.log('Testing imports...');
  
  import('./s3Utils.js').then(() => {
    console.log('✅ s3Utils.js imports successfully');
  }).catch(error => {
    console.error('❌ s3Utils.js import error:', error);
  });

  import('./mediaServer.js').then(() => {
    console.log('✅ mediaServer.js imports successfully');
  }).catch(error => {
    console.error('❌ mediaServer.js import error:', error);
  });

  import('./webhook.js').then(() => {
    console.log('✅ webhook.js imports successfully');
  }).catch(error => {
    console.error('❌ webhook.js import error:', error);
  });

} catch (error) {
  console.error('❌ Critical error:', error);
}

console.log('Test completed');
