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
        { campo: "verificados", cor: "--grafico-verde" },
        { campo: "pendencias", cor: "--grafico-ambar" },
        { campo: "aguardando", cor: "--grafico-cinza" }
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

        const estilos = getComputedStyle(canvas);
        const tamanhoFonte = parseFloat(estilos.fontSize);
        const maximo = Math.max(...dados.map(ponto => series.reduce((total, s) => total + ponto[s.campo], 0)), 1);
        const passo = Math.max(1, Math.ceil(maximo / 4));
        const limite = Math.ceil(maximo / passo) * passo;
        ctx.font = `${estilos.fontWeight} ${estilos.fontSize} ${estilos.fontFamily}`;
        ctx.textBaseline = "middle";
        const esquerda = Math.ceil(ctx.measureText(String(limite)).width) + 15;
        const base = altura - tamanhoFonte * 2;
        const topo = tamanhoFonte / 2 + 4;
        const direita = largura - 6;
        const alturaUtil = base - topo;
        const grupo = (direita - esquerda) / dados.length;
        const barra = Math.min(37, grupo * 0.65);
        const larguraRotulo = Math.max(...dados.map(ponto => ctx.measureText(ponto.mes).width)) + 10;
        const pular = Math.max(1, Math.ceil(larguraRotulo / grupo));
        const corGrade = estilos.getPropertyValue("--grafico-grade").trim();
        ctx.textAlign = "right";

        for (let valor = 0; valor <= limite; valor += passo) {
            const y = base - (valor / limite) * alturaUtil;
            ctx.strokeStyle = corGrade;
            ctx.beginPath();
            ctx.moveTo(esquerda, y);
            ctx.lineTo(direita, y);
            ctx.stroke();
            ctx.fillStyle = estilos.color;
            ctx.fillText(String(valor), esquerda - 7, y);
        }

        ctx.textAlign = "center";
        barras = dados.map((ponto, indice) => {
            const meio = esquerda + grupo * (indice + 0.5);
            let y = base;
            for (const [ordem, serie] of series.entries()) {
                if (!ponto[serie.campo]) continue;
                const alturaBarra = ponto[serie.campo] / limite * alturaUtil;
                ctx.fillStyle = estilos.getPropertyValue(serie.cor).trim();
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
            if (indice % pular === 0) {
                ctx.fillStyle = estilos.color;
                const margemRotulo = ctx.measureText(ponto.mes).width / 2 + 2;
                const centroRotulo = Math.min(largura - margemRotulo, Math.max(margemRotulo, meio));
                ctx.fillText(ponto.mes, centroRotulo, base + tamanhoFonte);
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
