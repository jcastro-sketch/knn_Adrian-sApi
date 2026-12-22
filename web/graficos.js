// Visualización de los resultados reales de la API; no vuelve a calcular KNN.
import { el, numero, porcentaje } from "./util.js";

const colores = ["#2874c6", "#dc7635", "#13836f", "#8a56b6", "#c44777", "#697c29"];
const svg = (nombre, atributos, ...hijos) => {
  const nodo = document.createElementNS("http://www.w3.org/2000/svg", nombre);
  for (const [clave, valor] of Object.entries(atributos || {})) nodo.setAttribute(clave, valor);
  nodo.append(...hijos);
  return nodo;
};

export function graficoVecinos(datos, p) {
  const { variables, datos: filas, etiquetas } = datos;
  const clases = [...new Set(etiquetas)];
  const color = clase => colores[clases.indexOf(clase) % colores.length];
  let ejeX = 0, ejeY = Math.min(1, variables.length - 1);
  const figura = el("div", { class: "knn-figura" });
  const vecinos = new Map(p.vecinos.map((v, i) => [v.observacion - 1, { ...v, puesto: i + 1 }]));
  const unaVariable = variables.length === 1;

  function dibujar() {
    const ancho = 600, alto = unaVariable ? 150 : 300;
    const izq = 72, der = ancho - 21, arriba = 20, abajo = alto - 38;
    function escala(j, inicio, fin) {
      const valores = [...filas.map(f => f[j]), p.valores[j]];
      let min = Math.min(...valores), max = Math.max(...valores);
      const margen = (max - min) * .12 || Math.max(1, Math.abs(min) * .05);
      min -= margen; max += margen;
      return { punto: v => inicio + (v - min) / (max - min) * (fin - inicio),
        marcas: Array.from({ length: 5 }, (_, i) => min + (max - min) * i / 4) };
    }
    const x = escala(ejeX, izq, der);
    const y = escala(ejeY, abajo, arriba);
    const punto = f => [x.punto(f[ejeX]), unaVariable ? (arriba + abajo) / 2 : y.punto(f[ejeY])];
    const [nx, ny] = punto(p.valores);
    const lienzo = svg("svg", { viewBox: `0 0 ${ancho} ${alto}`, class: "knn-dispersion",
      role: "img", "aria-label": "Datos conocidos, nueva observación y vecinos seleccionados por KNN" });

    for (const v of x.marcas) {
      const px = x.punto(v);
      lienzo.append(svg("line", { x1: px, x2: px, y1: arriba, y2: abajo, class: "knn-rejilla" }),
        svg("text", { x: px, y: abajo + 19, "text-anchor": "middle" }, numero(v)));
    }
    if (!unaVariable) for (const v of y.marcas) {
      const py = y.punto(v);
      lienzo.append(svg("line", { x1: izq, x2: der, y1: py, y2: py, class: "knn-rejilla" }),
        svg("text", { x: izq - 7, y: py + 4, "text-anchor": "end" }, numero(v)));
    }
    lienzo.append(svg("path", { d: `M${izq} ${arriba} V${abajo} H${der}`, class: "knn-ejes" }));

    for (const [i, v] of vecinos) {
      if (!filas[i]) continue;
      const [cx, cy] = punto(filas[i]);
      lienzo.append(svg("line", { x1: nx, y1: ny, x2: cx, y2: cy, class: "knn-conexion" }));
    }
    function marca(f, i, vecino) {
      const [cx, cy] = punto(f);
      const detalle = `Observación ${i + 1}: ${etiquetas[i]}` +
        (vecino ? ` · Vecino ${vecino.puesto} · Distancia: ${numero(vecino.distancia)}` : "");
      return svg("circle", { cx, cy, r: vecino ? 7 : 4.5, fill: color(etiquetas[i]),
        opacity: vecino ? 1 : .7, stroke: vecino ? "#1b2440" : "#fff", "stroke-width": vecino ? 2 : .75 },
        svg("title", null, detalle));
    }
    filas.forEach((f, i) => { if (!vecinos.has(i)) lienzo.append(marca(f, i)); });
    filas.forEach((f, i) => { if (vecinos.has(i)) lienzo.append(marca(f, i, vecinos.get(i))); });
    lienzo.append(svg("path", { d: `M${nx} ${ny - 10} L${nx + 10} ${ny} L${nx} ${ny + 10} L${nx - 10} ${ny} Z`,
      fill: "#f5be44", stroke: "#1b2440", "stroke-width": 2 },
      svg("title", null, `Nueva observación ${p.observacion}: ${p.prediccion}`)));
    figura.replaceChildren(lienzo);
  }

  const selector = (label, inicial, asignar) => el("label", null, label,
    el("select", { onchange: e => { asignar(+e.target.value); dibujar(); } },
      variables.map((v, i) => el("option", { value: i, selected: i === inicial }, v))));
  dibujar();

  const total = p.vecinos.length;
  const votos = Object.entries(p.votos).sort((a, b) => b[1] - a[1]);
  const ganados = p.votos[p.prediccion];
  const empate = votos.filter(([, n]) => n === ganados).length > 1;
  const explicacion = empate
    ? `Hubo empate con ${ganados} de ${total} votos por clase empatada. Entre las clases empatadas, ganó «${p.prediccion}» porque tiene el vecino más cercano.`
    : `De los ${total} vecinos más cercanos, ${ganados} pertenecen a «${p.prediccion}». Es la clase con más votos, por eso KNN la predice.`;

  return el("section", { class: "knn-panel" },
    el("div", { class: "knn-resumen" },
      el("div", null, el("small", null, `Predicción · Observación ${p.observacion}`),
        el("strong", { class: "knn-prediccion" }, p.prediccion)),
      el("div", { class: "knn-voto-destacado" }, el("small", null, "Votos a favor"),
        el("strong", null, `${ganados} de ${total} (${porcentaje(ganados / total)})`))),
    el("h3", null, "Vecinos más cercanos"),
    unaVariable ? el("p", { class: "ayuda" }, `Variable: ${variables[0]}`) :
      el("div", { class: "knn-selectores" }, selector("Eje X", ejeX, j => { ejeX = j; }),
        selector("Eje Y", ejeY, j => { ejeY = j; })),
    figura,
    el("div", { class: "knn-leyenda" },
      el("span", null, el("i", { class: "knn-nuevo" }), "Nueva observación"),
      el("span", null, el("i", { class: "knn-vecino" }), "Vecino elegido"),
      clases.map(c => el("span", null, el("i", { style: `background:${color(c)}` }), c))),
    el("p", { class: "ayuda" }, "Las líneas unen la nueva observación con los vecinos reales. " +
      (variables.length > 2 ? "Se muestran dos variables; " : "") +
      "KNN calcula las distancias con todas las variables estandarizadas. Los puntos pueden superponerse."),
    el("h3", null, "Distribución de votos"),
    el("div", { class: "knn-votos" }, votos.map(([c, n]) => el("div", null,
      el("div", { class: "knn-voto-etiqueta" }, el("span", null, c),
        el("strong", null, `${n}/${total} · ${porcentaje(n / total)}`)),
      el("div", { class: "knn-barra" }, el("div", { style: `width:${n / total * 100}%;background:${color(c)}` }))))),
    el("p", { class: "knn-explicacion" }, explicacion));
}
