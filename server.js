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
    url: "https://unipro.nexontv.cloud",
    username: "19999087213",
    password: "087213",
};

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

app.get("/stream", async (req, res) => {
    try {
        const urlIptv = req.query.url;
        const headersDisfarce = {
            "User-Agent": "VLC/3.0.6 LibVLC/3.0.6",
            Accept: "*/*",
            Connection: "keep-alive",
        };
        const video = await axios({
            method: "get",
            url: urlIptv,
            responseType: "stream",
            headers: headersDisfarce,
        });

        console.log(video.headers["Content-Type"]);
        const contentTypeSeguro = video.headers["content-type"] || "video/mp2t";
        res.setHeader("Content-Type", contentTypeSeguro);
        res.setHeader("Access-Control-Allow-Origin", "*");
        /** @type {import('stream').Readable} */
        const fluxoDeDados = video.data;
        fluxoDeDados.pipe(res);
    } catch (error) {
        console.log(error);
    }
});

const PORT = process.env.PORT;

app.listen(PORT, () => console.log("Backend rodando na porta:", PORT));
