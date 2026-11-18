// MAVIX GADIS PROXY - V2 BETUL
export default {
  async fetch(request, env) {
    if (request.headers.get("Upgrade") === "websocket") {
      const url = new URL(request.url);
      const connectionId = url.searchParams.get("ConnectionId") || crypto.randomUUID();
      const bingUrl = `wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=6A5AA1D4EAFF4E9FB9E7F9D5C68D38FD&ConnectionId=${connectionId}`;

      // Buat kunci WebSocket yang betul
      const keyBytes = crypto.getRandomValues(new Uint8Array(16));
      let keyStr = "";
      for (let i = 0; i < keyBytes.length; i++) keyStr += String.fromCharCode(keyBytes[i]);
      const wsKey = btoa(keyStr);

      const bingSocket = await fetch(bingUrl, {
        headers: {
          "Upgrade": "websocket",
          "Connection": "Upgrade",
          "Sec-WebSocket-Version": "13",
          "Sec-WebSocket-Key": wsKey,
          "Sec-WebSocket-Protocol": "chat",
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0",
          "Origin": "https://www.bing.com",
        }
      });

      if (bingSocket.status !== 101 || !bingSocket.webSocket) {
        return new Response("Gagal sambung ke Bing: " + bingSocket.status, { status: 500 });
      }

      const clientPair = new WebSocketPair();
      const [client, server] = Object.values(clientPair);
      server.accept();
      const bingWs = bingSocket.webSocket;
      bingWs.accept();

      server.addEventListener("message", (e) => { try { bingWs.send(e.data); } catch {} });
      server.addEventListener("close", () => { try { bingWs.close(); } catch {} });
      server.addEventListener("error", () => { try { bingWs.close(); } catch {} });
      bingWs.addEventListener("message", (e) => { try { server.send(e.data); } catch {} });
      bingWs.addEventListener("close", () => { try { server.close(); } catch {} });
      bingWs.addEventListener("error", () => { try { server.close(); } catch {} });

      return new Response(null, { status: 101, webSocket: client });
    }
    return new Response("Mavix Gadis Proxy Jalan Bos!", { headers: { "Access-Control-Allow-Origin": "*" } });
  }
};
