import "dotenv/config";
import express from "express";
import cors from "cors";
import { Xtream } from "@iptv/xtream-api";
import axios from "axios";

const app = express();
app.use(
    cors({
        origin: "*",
        methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type"],
    }),
);

const config = {
    url: process.env.URL,
    username: process.env.USER_IPTV,
    password: process.env.PASSWORD,
};

console.log(process.env.URL);
console.log(process.env.USER_IPTV);
console.log(process.env.PASSWORD);

const xtream = new Xtream(config);

app.get("/canais", async (req, res) => {
    try {
        // const xtream = new Xtream(config);
        const canais = await xtream.getChannels(); // Exemplo de método da lib
        res.json(canais);
        console.log(canais);
    } catch (error) {
        res.status(500).json({
            message: "Erro ao conectar à IPTV",
            details: error.message,
        });
    }
});

app.get("/categories", async (req, resp) => {
    try {
        // const xtream = new Xtream(config);
        const categories = await xtream.getChannelCategories(); // Exemplo de método da lib
        resp.json(categories);
        // console.log(categories);
    } catch (error) {
        resp.status(500).json({
            message: "Erro ao conectar à IPTV",
            details: error.message,
        });
    }
});

app.get("/user", async (req, res) => {
    try {
        const user = await xtream.getProfile();
        if (user) {
            res.json(user);
            console.log(user);
        } else {
            res.json({
                name: config.username,
                status: "active",
            });
            console.log(user);
        }

        // console.log(user);
    } catch (error) {
        res.status(500).json({
            error: "Erro no fetch manual",
            details: error.message,
        });
    }
});

// app.get("/stream", async (req, res) => {
//     // req.setTimeout(0);
//     res.setTimeout(0);
//     try {
//         const urlIptv = req.query.url;
//         const headersDisfarce = {
//             "User-Agent": "VLC/3.0.6 LibVLC/3.0.6",
//             Accept: "*/*",
//             Connection: "keep-alive",
//         };
//         const video = await axios({
//             method: "get",
//             url: urlIptv,
//             responseType: "stream",
//             headers: headersDisfarce,
//             decompress: false,
//             timeout: 0,
//         });

//         const contentTypeSeguro = video.headers["content-type"] || "video/mp2t";
//         res.setHeader("Content-Type", contentTypeSeguro);
//         res.setHeader("Access-Control-Allow-Origin", "*");

//         res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
//         res.setHeader("Pragma", "no-cache");
//         res.setHeader("Expires", "0");
//         res.setHeader("Connection", "keep-alive");

//         /** @type {import('stream').Readable} */
//         const fluxoDeDados = video.data;
//         req.on("close", () => {
//             console.log(
//                 "🛑 O utilizador fechou a aba ou mudou de canal. Parando o download da IPTV...",
//             );
//             fluxoDeDados.destroy(); // Corta a mangueira na fonte!
//         });
//         fluxoDeDados.pipe(res);
//     } catch (error) {
//         console.log("Erro na rota /stream:", error.message);
//         if (!res.headersSent) {
//             res.status(500).json({
//                 erro: "Falha ao processar vídeo",
//                 detalhe: error.message,
//             });
//         }
//     }
// });

app.get("/stream", async (req, res) => {
    req.setTimeout(0);
    res.setTimeout(0);

    const urlIptv = req.query.url;
    if (!urlIptv) {
        return res.status(400).json({ erro: "URL não informada" });
    }

    const controller = new AbortController();
    let fluxoDeDados = null;

    const encerrarStream = () => {
        if (!controller.signal.aborted) {
            controller.abort();
        }
        if (fluxoDeDados && !fluxoDeDados.destroyed) {
            fluxoDeDados.destroy();
        }
    };

    // No Node 16+, use res.on("close") para detectar saída do cliente em GET
    res.on("close", () => {
        if (!res.writableEnded) {
            console.log(
                "🛑 Cliente desconectou ou trocou de canal. Encerrando IPTV...",
            );
            encerrarStream();
        }
    });

    try {
        const video = await axios({
            method: "get",
            url: urlIptv,
            responseType: "stream",
            signal: controller.signal,
            decompress: false,
            timeout: 0,
            headers: {
                "User-Agent": "VLC/3.0.6 LibVLC/3.0.6",
                Accept: "*/*",
                "Accept-Encoding": "identity",
                Connection: "keep-alive",
            },
        });

        if (controller.signal.aborted) {
            video.data.destroy();
            return;
        }

        fluxoDeDados = video.data;

        const contentTypeSeguro = video.headers["content-type"] || "video/mp2t";
        res.setHeader("Content-Type", contentTypeSeguro);
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Cache-Control", "no-store, no-cache, no-transform");
        res.setHeader("X-Accel-Buffering", "no");
        res.flushHeaders();

        fluxoDeDados.on("error", (err) => {
            if (err.code !== "ERR_CANCELED") {
                console.log("Erro no fluxo de dados:", err.message);
            }
            if (!res.writableEnded) {
                res.end();
            }
        });

        res.on("error", () => {
            encerrarStream();
        });

        fluxoDeDados.pipe(res);
    } catch (error) {
        if (axios.isCancel(error) || error.code === "ERR_CANCELED") {
            return;
        }
        console.log("Erro na rota /stream:", error.message);
        if (!res.headersSent) {
            res.status(500).json({
                erro: "Falha ao processar vídeo",
                detalhe: error.message,
            });
        } else if (!res.writableEnded) {
            res.end();
        }
    }
});

const PORT = process.env.PORT;

const server = app.listen(PORT, () => console.log("Backend rodando na porta:", PORT));
server.requestTimeout = 0;
server.headersTimeout = 0;
server.setTimeout(0);
