"use strict";

function iniciarGrafico(raiz, dados) {
    const canvas = raiz.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx || !dados.length) return;

    const detalhe = document.createElement("output");
    detalhe.className = "grafico-dado";
    detalhe.hidden = true;
    raiz.append(detalhe);

    const series = [
        { campo: "verificados", cor: "#5f977d" },
        { campo: "pendencias", cor: "#d7a44c" },
        { campo: "aguardando", cor: "#b7c7bf" }
    ];
    let barras = [];

    function desenhar() {
        const largura = canvas.clientWidth;
        const altura = canvas.clientHeight;
        if (!largura || !altura) return;
        const escala = Math.min(window.devicePixelRatio || 1, 3);
        canvas.width = Math.round(largura * escala);
        canvas.height = Math.round(altura * escala);
        ctx.scale(escala, escala);

        const esquerda = 31;
        const base = altura - 26;
        const topo = 13;
        const direita = largura - 6;
        const maximo = Math.max(...dados.map(ponto => series.reduce((total, s) => total + ponto[s.campo], 0)), 1);
        const passo = Math.max(1, Math.ceil(maximo / 4));
        const limite = Math.ceil(maximo / passo) * passo;
        const alturaUtil = base - topo;
        const grupo = (direita - esquerda) / dados.length;
        const barra = Math.min(37, grupo * 0.65);
        ctx.font = '12px "Segoe UI", system-ui, sans-serif';
        ctx.textBaseline = "middle";
        ctx.textAlign = "right";

        for (let valor = 0; valor <= limite; valor += passo) {
            const y = base - (valor / limite) * alturaUtil;
            ctx.strokeStyle = "#e2eae5";
            ctx.beginPath();
            ctx.moveTo(esquerda, y);
            ctx.lineTo(direita, y);
            ctx.stroke();
            ctx.fillStyle = "#53685d";
            ctx.fillText(String(valor), esquerda - 7, y);
        }

        ctx.textAlign = "center";
        barras = dados.map((ponto, indice) => {
            const meio = esquerda + grupo * (indice + 0.5);
            let y = base;
            for (const [ordem, serie] of series.entries()) {
                if (!ponto[serie.campo]) continue;
                const alturaBarra = ponto[serie.campo] / limite * alturaUtil;
                ctx.fillStyle = serie.cor;
                if (typeof ctx.roundRect === "function" && !series.slice(ordem + 1).some(s => ponto[s.campo])) {
                    ctx.beginPath();
                    const raio = Math.min(4, barra / 2, alturaBarra);
                    ctx.roundRect(meio - barra / 2, y - alturaBarra, barra, alturaBarra, [raio, raio, 0, 0]);
                    ctx.fill();
                } else {
                    ctx.fillRect(meio - barra / 2, y - alturaBarra, barra, alturaBarra);
                }
                y -= alturaBarra;
            }
            const pular = Math.max(1, Math.ceil(42 / grupo));
            if (indice % pular === 0) {
                ctx.fillStyle = "#53685d";
                ctx.fillText(ponto.mes, meio, base + 13);
            }
            return { centro: meio, largura: grupo, ponto };
        });
    }

    canvas.addEventListener("pointermove", evento => {
        const x = evento.clientX - canvas.getBoundingClientRect().left;
        const item = barras.find(b => Math.abs(b.centro - x) < b.largura / 2);
        detalhe.hidden = !item;
        if (item) {
            const p = item.ponto;
            detalhe.textContent = `${p.mes} · ${p.verificados} sem bloqueio · ${p.pendencias} pendentes · ${p.aguardando} aguardando`;
        }
    });
    canvas.addEventListener("pointerleave", () => { detalhe.hidden = true; });
    desenhar();
    if ("ResizeObserver" in window) new ResizeObserver(desenhar).observe(canvas);
}

const grafico = document.querySelector("#grafico-qualidade");
const dados = document.querySelector("#serie-mensal");
if (grafico && dados) iniciarGrafico(grafico, JSON.parse(dados.textContent));
