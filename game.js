/* ===================== VARIABLES GLOBALES ===================== */
let historial = [];
let sumaTurnos = 0;

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const panel = document.getElementById("panel");
const sumaDiv = document.getElementById("suma");
const objetivoDiv = document.getElementById("objetivo");
const turnoDiv = document.getElementById("turno");
const cartasDiv = document.getElementById("cartas");
const menu = document.getElementById("menu");
const indicacion = document.getElementById("indicacion");

const filas = 7, columnas = 6;
let tablero, posFila, posCol;
let suma, objetivo, juegoTerminado;
let turnoEspecial, numerosEspeciales, seisUsado;

const colorPorId = { 1: "#f44336", 2: "#2196f3", 3: "#4caf50" };
let jugadores = [];
let turnoOrden = [];
let turnoIndex = 0;
let deck = [];
let elecciones = new Map();
let totalParticipantes = 0;

/* ===================== CONFIGURACIÓN DE JUEGO ===================== */
function configurarJuego(humanos, bots){
    jugadores = [];
    elecciones.clear();
    turnoOrden = [];
    turnoIndex = 0;
    totalParticipantes = humanos + bots;

    for(let i=1;i<=humanos;i++) jugadores.push({ id:i, nombre:`Jugador ${i}`, tipo:"humano" });
    for(let j=1;j<=bots;j++) jugadores.push({ id:humanos+j, nombre:`Bot ${j}`, tipo:"bot" });

    menu.style.display = "none";
    cartasDiv.style.display = "grid";
    indicacion.style.display = "block";
    indicacion.textContent = "Selecciona tu carta…";

    barajarDeck();
    renderizarCartas();
    seleccionarCartasBotsPendientes();
}

function barajarDeck(){
    deck = Array.from({length:10}, (_,i)=>i+1);
    for(let i=deck.length-1;i>0;i--){
        const j = Math.floor(Math.random()*(i+1));
        [deck[i],deck[j]]=[deck[j],deck[i]];
    }
}

function renderizarCartas(){
    cartasDiv.innerHTML = "";
    deck.forEach(valor=>{
        const card = document.createElement("div");
        card.className = "carta";
        card.textContent = "?";
        card.dataset.value = valor;
        card.dataset.taken = "false";
        cartasDiv.appendChild(card);

        card.addEventListener("click", ()=>{
            if(elecciones.size>=totalParticipantes) return;
            const humanoPend = jugadores.find(p=>p.tipo==="humano" && !elecciones.has(p.id));
            if(!humanoPend || card.dataset.taken==="true") return;

            jugarJugador(humanoPend, card);
        });
    });
}

/* ===================== FUNCIONES DE JUEGO ===================== */
function jugarJugador(jugador, cartaEl){
    cartaEl.dataset.taken = "true";
    cartaEl.classList.add("seleccionada");
    cartaEl.style.boxShadow = `0 0 0 4px ${colorPorId[jugador.id]}`;
    elecciones.set(jugador.id, {valor: parseInt(cartaEl.dataset.value), cartaEl});

    seleccionarCartasBotsPendientes();

    if(elecciones.size===totalParticipantes) revelarCartasYOrden();
}

function cartasLibres(){
    return Array.from(document.querySelectorAll(".carta")).filter(c=>c.dataset.taken==="false");
}

function seleccionarCartasBotsPendientes(){
    const botsPend = jugadores.filter(p=>p.tipo==="bot" && !elecciones.has(p.id));
    botsPend.forEach(bot=>{
        const libres = cartasLibres();
        if(libres.length===0) return;
        const pick = libres[Math.floor(Math.random()*libres.length)];
        pick.dataset.taken = "true";
        pick.classList.add("seleccionada");
        pick.style.boxShadow = `0 0 0 4px ${colorPorId[bot.id]}`;
        elecciones.set(bot.id, {valor: parseInt(pick.dataset.value), cartaEl: pick});
    });
    if(elecciones.size===totalParticipantes) setTimeout(revelarCartasYOrden,300);
}

function revelarCartasYOrden(){
    indicacion.style.display = "none";
    elecciones.forEach(({valor,cartaEl})=>{
        cartaEl.classList.add("flip-out");
        setTimeout(()=>{
            cartaEl.textContent = valor;
            cartaEl.classList.remove("flip-out");
            cartaEl.classList.add("revelada","flip-in");
            setTimeout(()=>cartaEl.classList.remove("flip-in"),260);
        },250);
    });

    setTimeout(()=>{
        definirTurnos();
        cartasDiv.style.display = "none";
        iniciarPartida();
    },650);
}

function definirTurnos(){
    const picks = jugadores.map(j=>({id:j.id,nombre:j.nombre,valor:elecciones.get(j.id).valor}));
    if(picks.length===2){
        if(picks[0].valor===picks[1].valor) turnoOrden = Math.random()<0.5?[picks[0].id,picks[1].id]:[picks[1].id,picks[0].id];
        else turnoOrden = picks.sort((a,b)=>b.valor-a.valor).map(p=>p.id);
        alert(`Cartas: ${picks[0].nombre}=${picks[0].valor} | ${picks[1].nombre}=${picks[1].valor}\nComienza: ${nombreActual()}`);
    } else if(picks.length===3){
        turnoOrden = picks.sort((a,b)=>a.valor-b.valor).map(p=>p.id);
        alert(`Orden de turnos (menor→mayor): ${nombreDe(turnoOrden[0])} → ${nombreDe(turnoOrden[1])} → ${nombreDe(turnoOrden[2])}`);
    }
}

function nombreDe(id){ const p = jugadores.find(j=>j.id===id); return p?p.nombre:`J${id}`; }
function jugadorActual(){ return jugadores.find(j=>j.id===turnoOrden[turnoIndex]); }
function nombreActual(){ const a = jugadorActual(); return a?a.nombre:"-"; }
function siguienteTurno(){ turnoIndex=(turnoIndex+1)%turnoOrden.length; actualizarPanel(); if(jugadorActual()?.tipo==="bot" && !juegoTerminado) setTimeout(jugarBot,500); }

/* ===================== INICIO PARTIDA ===================== */
function iniciarPartida(){
    tablero = Array.from({length:filas},()=>Array(columnas).fill(0));
    posFila = 0; posCol = 0;
    suma = 0; objetivo = null; juegoTerminado = false;
    turnoEspecial = 1; numerosEspeciales = []; seisUsado = false;

    canvas.style.display="block";
    panel.style.display="block";
    actualizarPanel();
    dibujar();

    if(jugadorActual()?.tipo==="bot") setTimeout(jugarBot,600);
}

/* ===================== DIBUJO ===================== */
function hexToPixel(col,row,size){
    const w=Math.sqrt(3)*size, h=2*size, horiz=w, vert=0.75*h;
    const gridW=columnas*horiz+w/2, gridH=filas*vert+h/2;
    const originX=(canvas.width-gridW)/2+size, originY=(canvas.height-gridH)/2+size;
    const x=originX+col*horiz+(row%2)*(w/2);
    const y=originY+row*vert;
    return {x,y,size};
}

function dibujarHexagono(cx,cy,size,fillColor=null,strokeColor="#000"){
    ctx.beginPath();
    for(let i=0;i<6;i++){
        const angle=Math.PI/3*i+Math.PI/6;
        const vx=cx+size*Math.cos(angle);
        const vy=cy+size*Math.sin(angle);
        if(i===0) ctx.moveTo(vx,vy); else ctx.lineTo(vx,vy);
    }
    ctx.closePath();
    ctx.lineWidth=1; ctx.strokeStyle=strokeColor; ctx.stroke();
    if(fillColor){ ctx.fillStyle=fillColor; ctx.fill(); }
}

function dibujarTablero(){
    ctx.clearRect(0,0,canvas.width,canvas.height);
    const size=30;
    for(let f=0;f<filas;f++){
        for(let c=0;c<columnas;c++){
            const {x,y}=hexToPixel(c,f,size);
            dibujarHexagono(x,y,size,null);
            const jugador=tablero[f][c];
            if(jugador!==0) dibujarHexagono(x,y,size,colorPorId[jugador]);
            ctx.fillStyle="#1a73e8";
            ctx.font="14px Arial"; ctx.textAlign="center"; ctx.textBaseline="middle";
            ctx.fillText(c+1,x,y);
        }
    }
}

function dibujarCursor(){
    const size=30;
    const {x,y}=hexToPixel(posCol,posFila,size);
    ctx.beginPath();
    for(let i=0;i<6;i++){
        const angle=Math.PI/3*i+Math.PI/6;
        const vx=x+(size-2)*Math.cos(angle);
        const vy=y+(size-2)*Math.sin(angle);
        if(i===0) ctx.moveTo(vx,vy); else ctx.lineTo(vx,vy);
    }
    ctx.closePath();
    ctx.lineWidth=3;
    ctx.strokeStyle=colorPorId[turnoOrden[turnoIndex]]||"#000";
    ctx.stroke();
}

function dibujar(){ dibujarTablero(); dibujarCursor(); }
function actualizarPanel(){
    sumaDiv.textContent=suma;
    objetivoDiv.textContent=objetivo!==null?objetivo:"-";
    const act=jugadorActual();
    turnoDiv.textContent=act?act.nombre:"-";
    turnoDiv.style.background=act?colorPorId[act.id]:"#999";
}

/* ===================== JUGAR ===================== */
function colocarFicha(){
    if(juegoTerminado) return;
    const idAct=turnoOrden[turnoIndex];
    const valor=posCol+1;

    if(tablero[posFila][posCol] !== 0){
        alert("Esta casilla ya está ocupada. Elige otra.");
        return;
    }

    if(turnoEspecial<=3){
        if(turnoEspecial<=2){
            if(valor<4||valor>6){ alert("En los primeros 2 turnos debes elegir un número entre 4 y 6."); return; }
            if(valor===6 && seisUsado){ alert("El 6 solo puede usarse una vez en los dos primeros turnos."); return; }
            if(valor===6) seisUsado=true;
            numerosEspeciales.push(valor); tablero[posFila][posCol]=idAct;
            if(turnoEspecial===2) alert("Multiplicación parcial: "+(numerosEspeciales[0]*numerosEspeciales[1]));
            turnoEspecial++; actualizarPanel(); dibujar(); siguienteTurno(); return;
        } else {
            if(valor<2||valor>4){ alert("En el tercer turno especial debes elegir entre 2 y 4."); return; }
            numerosEspeciales.push(valor); tablero[posFila][posCol]=idAct;
            objetivo=numerosEspeciales[0]*numerosEspeciales[1]*numerosEspeciales[2];
            alert("Objetivo establecido: "+objetivo); turnoEspecial++; actualizarPanel(); dibujar(); siguienteTurno(); return;
        }
    }

    tablero[posFila][posCol]=idAct; suma+=valor; sumaTurnos++;

    if(objetivo!==null){
        if(suma===objetivo){ alert(`¡${nombreDe(idAct)} gana alcanzando el objetivo exacto!`); juegoTerminado=true; terminarPartida(nombreDe(idAct),suma); }
        else if(suma>objetivo){if(suma > objetivo){
    // Buscar al jugador que se acercó más sin pasarse
    let ganadorCercano = null;
    let mejorSuma = -1;

    // Recorremos el tablero para contar los valores de cada jugador
    for(let f = 0; f < filas; f++){
        for(let c = 0; c < columnas; c++){
            const jugadorId = tablero[f][c];
            if(jugadorId !== 0){
                const valor = c + 1; // valor de la columna
                const totalJugador = valor; // si quieres sumar múltiples fichas por jugador, se puede adaptar
                if(totalJugador <= objetivo && totalJugador > mejorSuma){
                    mejorSuma = totalJugador;
                    ganadorCercano = nombreDe(jugadorId);
                }
            }
        }
    }

    if(!ganadorCercano) ganadorCercano = "Nadie"; // si nadie acertó

    alert(`${nombreDe(idAct)} se pasó de ${objetivo}. ¡${ganadorCercano} gana por aproximación!`);
    juegoTerminado = true;
    terminarPartida(ganadorCercano, suma);
    actualizarPanel();
    dibujar();
    return;
}
}
    }

    actualizarPanel(); dibujar(); if(!juegoTerminado) siguienteTurno();
}

function siguienteNombreSinAvanzar(){ return nombreDe(turnoOrden[(turnoIndex+1)%turnoOrden.length]); }

/* ===================== BOT ===================== */
function jugarBot(){
    if(juegoTerminado) return;
    const idAct = turnoOrden[turnoIndex];
    const bot = jugadores.find(j => j.id === idAct && j.tipo === "bot");
    if(!bot) return;

    let validas = [];
    for(let f = 0; f < filas; f++){
        for(let c = 0; c < columnas; c++){
            if(tablero[f][c] !== 0) continue;
            const v = c + 1;

            // Turnos especiales
            if(turnoEspecial <= 3){
                if(turnoEspecial <= 2){
                    if(v < 4 || v > 6) continue;
                    if(v === 6 && seisUsado) continue;
                } else {
                    if(v < 2 || v > 4) continue;
                }
            }

            validas.push({f,c,value: v});
        }
    }

    if(validas.length === 0) return;

    // Estrategia: si hay objetivo, elegir la carta que se acerque al objetivo sin pasarse
    let pick;
    if(objetivo !== null){
        let mejores = validas.filter(cell => suma + cell.value <= objetivo);
        if(mejores.length === 0) mejores = validas; // si todos se pasan, escoger cualquiera
        // escoger el valor más alto posible sin pasarse
        pick = mejores.reduce((a,b) => (a.value > b.value ? a : b));
    } else {
        // sin objetivo, elegir aleatorio
        pick = validas[Math.floor(Math.random()*validas.length)];
    }

    posFila = pick.f;
    posCol = pick.c;
    colocarFicha();
}


/* ===================== CONTROLES TECLADO ===================== */
document.addEventListener("keydown",e=>{
    if(canvas.style.display!=="block" || juegoTerminado) return;
    const actual=jugadorActual();
    if(!actual||actual.tipo!=="humano") return;
    if(e.key==="ArrowLeft" && posCol>0) posCol--;
    if(e.key==="ArrowRight" && posCol<columnas-1) posCol++;
    if(e.key==="ArrowUp" && posFila>0) posFila--;
    if(e.key==="ArrowDown" && posFila<filas-1) posFila++;
    if(e.key==="Enter") colocarFicha();
    dibujar();
});

/* ===================== TERMINAR PARTIDA ===================== */
function terminarPartida(ganador,numeroAlcanzado){
    historial.push({ ganador, turnos: sumaTurnos, objetivo, alcanzado: numeroAlcanzado });
    document.getElementById("btn-reiniciar").style.display="inline-block";
}

document.getElementById("btn-reiniciar").addEventListener("click",()=>{
    menu.style.display="block"; canvas.style.display="none"; panel.style.display="none"; cartasDiv.style.display="none"; indicacion.style.display="none";
    actualizarHistorial(); sumaTurnos=0; document.getElementById("btn-reiniciar").style.display="none";
});

function actualizarHistorial(){
    const tbody=document.querySelector("#tabla-historial tbody");
    tbody.innerHTML="";
    historial.forEach(h=>{
        const fila=document.createElement("tr");
        fila.innerHTML=`<td>${h.ganador}</td><td>${h.turnos}</td><td>${h.objetivo}</td><td>${h.alcanzado}</td>`;
        tbody.appendChild(fila);
    });
}
