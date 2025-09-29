import http from "http";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const HTML_FILE_PATH = path.resolve(__dirname, "../client/index.html");
const FILE_PATH = path.resolve(__dirname, "./static/example.txt");

// 定时修改 example.txt 文件内容，模拟文件被修改
function modifyExampleTxt() {
  setInterval(() => {
    const fileContent = fs.readFileSync(FILE_PATH, "utf-8");
    const prefix = fileContent.split("-")[0];
    const newContent = `${prefix}-${Date.now()}`;
    fs.writeFileSync(FILE_PATH, newContent);
    console.log("example.txt 文件已修改");
  }, 30 * 1000);
}
modifyExampleTxt();

const HEADERS = {
  "access-control-allow-origin": "*",
};
const httpServer = http.createServer((req, res) => {
  const txtFile = fs.readFileSync(FILE_PATH, "utf-8");
  const url = req.url;
  if (url === "/" || url === "/index.html") {
    const html = fs.readFileSync(HTML_FILE_PATH, "utf-8");
    res.writeHead(200, { "Content-Type": "text/html", ...HEADERS });
    return res.end(html);
  }

  // 强缓存
  if (url === "/expires") {
    res.writeHead(200, {
      ...HEADERS,
      Expires: new Date(Date.now() + 30 * 1000).toUTCString(), // 30s之后缓存失效
    });
    return res.end(txtFile);
  }

  if (url === "/max-age") {
    res.writeHead(200, {
      ...HEADERS,
      "Cache-Control": "max-age=30", // 30s之后缓存失效
    });
    return res.end(txtFile);
  }

  // 协商缓存
  if (url === "/last-modified") {
    const ifModifiedSince = req.headers["if-modified-since"];
    const stats = fs.statSync(FILE_PATH);
    if (ifModifiedSince === stats.mtime.toUTCString()) {
      res.writeHead(304, HEADERS);
    } else {
      res.writeHead(200, {
        ...HEADERS,
        "Cache-Control": "no-cache", // 告诉浏览器，下次请求走协商缓存，如果不设置的话会导致浏览器的走强缓存
        "Last-Modified": stats.mtime.toUTCString(), // 文件修改时间
      });
    }
    return res.end(txtFile);
  }

  if (url === "/eTag") {
    const ifNoneMatch = req.headers["if-none-match"];
    const fileBuffer = fs.readFileSync(FILE_PATH);
    const Etag = crypto.createHash("md5").update(fileBuffer).digest("hex");
    if (ifNoneMatch === Etag) {
      res.writeHead(304, HEADERS);
    } else {
      res.writeHead(200, {
        ...HEADERS,
        "Cache-Control": "no-cache", // 告诉浏览器，下次请求走协商缓存，如果不设置的话会导致浏览器的走强缓存
        Etag: Etag, // 文件的etag
      });
    }
    return res.end(txtFile);
  }

  res.end(txtFile);
});

httpServer.listen(3000, () => {
  console.log("server is running at http://localhost:3000");
});
