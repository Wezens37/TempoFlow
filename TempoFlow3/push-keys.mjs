// Generate VAPID keys locally. Do not commit or share the private key.
import webpush from 'web-push';
const k=webpush.generateVAPIDKeys();console.log(`VAPID_PUBLIC_KEY=${k.publicKey}\nVAPID_PRIVATE_KEY=${k.privateKey}`);
