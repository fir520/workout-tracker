const files={"180.png": "b7ef61e3f6c0594a109dc502bef0ab838f74bc870745e24fb14a6833dff1edf5", "192.png": "0f07f303e43caf9483af69c0e24c5790605b84704d11d880f9f08e48cc5ed09f", "512.png": "c1da102183b75a797a5283fb759823d3b4d3db5e5365abe6a81012e0d0abb6cc", "CREDITS.txt": "c67bd3878d1cac57a9883878aa26781557341549463d375af3ea8c65227e6e77", "app.js": "14393db972990641378920185692da0b59cc82979cbc6ed1e5ad3f1f522d680c", "index.html": "84f59899ba7740b1ce6bf08931db92168236b65abfcf8fc8822caf05402fe1c4", "lift.svg": "30d1aedadc11e75f7638d32963b77f9740dbd66f926b1650485c274eb3fe0388", "manifest.webmanifest": "d425278083957436f14698ff62dae65cde746751ac466cc57b27a928e6b74826", "motion.js": "d82ec761692916600d73c8c4ff4d64ed944f078fb42dd5d2c81a7b51f87af544", "poses.webp": "52bf5cd0054af13874b4d8ca35fff998e966a9669c116af13927b463f175319c", "studio.js": "f31f8591584bc2540a080f1fec7c3fa89d0f1612efaedca7d61ba7eab35c9dc5", "style.css": "21b54044d057d98b4c518dd529aa38615a091df805a941146e89302d36d3d03e", "workout-program.json": "a9fdf13f18a90a25d44f60c98b549d2b2f35745a7ea768ee74c6876dc8d2d739"},version="8a93273b582b3dc9"
const base = self.registration.scope,
  cacheName = "workout-tracker-" + version;
async function valid(response, path) {
  if (!response?.ok) return false;
  let digest = await crypto.subtle.digest(
    "SHA-256",
    await response.clone().arrayBuffer(),
  );
  return (
    Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("") === files[path]
  );
}
async function populate(repair = false) {
  let cache = await caches.open(cacheName);
  for (let path of Object.keys(files)) {
    let url = base + path;
    if (repair && (await valid(await cache.match(url), path))) continue;
    let res = await fetch(url, { cache: "reload" });
    if (!(await valid(res, path))) throw Error("Release mismatch");
    await cache.put(url, res);
  }
}
self.oninstall = (e) => e.waitUntil(populate());
self.onactivate = (e) =>
  e.waitUntil(
    (async () => {
      await self.clients.claim();
      for (let k of await caches.keys())
        if (k.startsWith("workout-tracker-") && k != cacheName)
          await caches.delete(k);
    })(),
  );
self.onmessage = (e) => {
  if (e.data == "activate") e.waitUntil(self.skipWaiting());
  if (e.data == "verify")
    e.waitUntil(
      populate(true).then(
        () => e.ports[0].postMessage(true),
        () => e.ports[0].postMessage(false),
      ),
    );
};
self.onfetch = (e) => {
  let path = e.request.url.slice(base.length) || "index.html";
  if (!e.request.url.startsWith(base) || !Object.hasOwn(files, path)) return;
  e.respondWith(
    (async () => {
      let cache = await caches.open(cacheName);
      return (await cache.match(base + path)) || fetch(e.request);
    })(),
  );
};
