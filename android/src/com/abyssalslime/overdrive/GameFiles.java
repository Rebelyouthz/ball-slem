package com.abyssalslime.overdrive;

import android.content.res.AssetFileDescriptor;
import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayInputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/** Hands the game its own files out of the app, as if they came from a page. */
final class GameFiles {
  /** Kept by Google for exactly this, so it can never be somebody's page. The save belongs to this name: never change it. */
  static final String HOST = "appassets.androidplatform.net";

  private static final Map<String, String> KINDS = new HashMap<>();

  static {
    String[] all = {
      "html", "text/html", "js", "text/javascript", "css", "text/css", "json", "application/json", "webmanifest", "application/manifest+json",
      "webp", "image/webp", "png", "image/png", "jpg", "image/jpeg", "svg", "image/svg+xml", "woff2", "font/woff2",
      "mp3", "audio/mpeg", "ogg", "audio/ogg", "m4a", "audio/mp4", "wav", "audio/wav", "mp4", "video/mp4", "vtt", "text/vtt", "wasm", "application/wasm",
    };
    for (int i = 0; i < all.length; i += 2) KINDS.put(all[i], all[i + 1]);
  }

  private final AssetManager assets;

  GameFiles(AssetManager assets) {
    this.assets = assets;
  }

  /** Null for everything that is not the game's own. */
  WebResourceResponse answer(Uri url, Map<String, String> asked) {
    if (!HOST.equals(url.getHost())) return null;
    String path = url.getPath();
    path = path == null || path.equals("/") ? "index.html" : path.substring(1);
    String kind = KINDS.get(path.substring(path.lastIndexOf('.') + 1));
    if (kind == null) kind = "application/octet-stream";
    String text = kind.startsWith("text/") || kind.endsWith("json") || kind.endsWith("+xml") ? "utf-8" : null;
    Map<String, String> head = new HashMap<>();
    head.put("Cache-Control", "no-store");
    head.put("Access-Control-Allow-Origin", "*");
    try {
      long[] part = range(asked);
      if (part != null) {
        long size;
        // Only what lies unpacked has a length of its own. Films do, and only they are asked for in parts.
        try (AssetFileDescriptor f = assets.openFd("game/" + path)) {
          size = f.getLength();
        }
        long from = part[0] < 0 ? Math.max(0, size + part[0]) : part[0];
        long to = part[1] < 0 ? size - 1 : Math.min(size - 1, part[1]);
        if (from > to) {
          head.put("Content-Range", "bytes */" + size);
          return new WebResourceResponse(kind, text, 416, "Range Not Satisfiable", head, new ByteArrayInputStream(new byte[0]));
        }
        InputStream in = assets.open("game/" + path, AssetManager.ACCESS_RANDOM);
        for (long left = from; left > 0;) {
          long step = in.skip(left);
          if (step <= 0) break;
          left -= step;
        }
        head.put("Accept-Ranges", "bytes");
        head.put("Content-Range", "bytes " + from + "-" + to + "/" + size);
        head.put("Content-Length", String.valueOf(to - from + 1));
        return new WebResourceResponse(kind, text, 206, "Partial Content", head, new Part(in, to - from + 1));
      }
      return new WebResourceResponse(kind, text, 200, "OK", head, assets.open("game/" + path, AssetManager.ACCESS_STREAMING));
    } catch (IOException missing) {
      return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", head, new ByteArrayInputStream(new byte[0]));
    }
  }

  /** From and to, -1 where the end is open. A single negative number means that many bytes from the end. */
  static long[] range(Map<String, String> asked) {
    if (asked == null) return null;
    String r = null;
    for (Map.Entry<String, String> e : asked.entrySet()) if ("range".equalsIgnoreCase(e.getKey())) r = e.getValue();
    if (r == null || !r.startsWith("bytes=") || r.indexOf(',') >= 0) return null;
    int dash = r.indexOf('-');
    try {
      String a = r.substring(6, dash).trim();
      String b = r.substring(dash + 1).trim();
      if (a.isEmpty()) return b.isEmpty() ? null : new long[] {-Long.parseLong(b), -1};
      return new long[] {Long.parseLong(a), b.isEmpty() ? -1 : Long.parseLong(b)};
    } catch (RuntimeException odd) {
      return null;
    }
  }

  /** The first bytes of a stream, and no more. */
  private static final class Part extends FilterInputStream {
    private long left;

    Part(InputStream in, long length) {
      super(in);
      left = length;
    }

    @Override
    public int read() throws IOException {
      if (left <= 0) return -1;
      int b = super.read();
      if (b >= 0) left--;
      return b;
    }

    @Override
    public int read(byte[] to, int at, int length) throws IOException {
      if (left <= 0) return -1;
      int n = super.read(to, at, (int) Math.min(length, left));
      if (n > 0) left -= n;
      return n;
    }

    @Override
    public int available() throws IOException {
      return (int) Math.min(left, super.available());
    }
  }
}
