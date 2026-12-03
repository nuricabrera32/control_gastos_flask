let fechasSeleccionadas = new Set();

function formatearNumero(num) {
  const redondeado = Math.round(num * 100) / 100;
  return Number.isInteger(redondeado)
    ? redondeado.toString()
    : redondeado.toString().replace(".", ",");
}

// Renderiza los días del mes elegido en el calendario
function renderizarCalendario(mesStr) {
  const [anio, mes] = mesStr.split("-").map(Number);
  const contenedor = document.getElementById("calendar-days");
  const titulo = document.getElementById("titulo-calendario");

  const fechaRef = new Date(anio, mes - 1, 1);
  titulo.textContent = fechaRef.toLocaleDateString("es-BO", {
    month: "long",
    year: "numeric",
  });

  contenedor.innerHTML = "";

  // Ajustar inicio a Lunes (0 = Lun, ..., 6 = Dom)
  const primerDiaSemana = (fechaRef.getDay() + 6) % 7;
  const diasEnMes = new Date(anio, mes, 0).getDate();

  for (let i = 0; i < primerDiaSemana; i++) {
    const empty = document.createElement("div");
    empty.className = "cal-day empty";
    contenedor.appendChild(empty);
  }

  for (let dia = 1; dia <= diasEnMes; dia++) {
    const fecha = new Date(anio, mes - 1, dia);
    const diaSemana = fecha.getDay(); // 0=Dom, 1=Lun ... 5=Vie, 6=Sab
    const iso = `${anio}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = dia;
    btn.className = "cal-day";

    if (diaSemana === 0 || diaSemana === 6) {
      btn.classList.add("disabled");
      btn.disabled = true;
    } else {
      if (fechasSeleccionadas.has(iso)) {
        btn.classList.add("selected");
      }
      btn.addEventListener("click", () => {
        if (fechasSeleccionadas.has(iso)) {
          fechasSeleccionadas.delete(iso);
          btn.classList.remove("selected");
        } else {
          fechasSeleccionadas.add(iso);
          btn.classList.add("selected");
        }
        sincronizarCalendarioATabla();
      });
    }

    contenedor.appendChild(btn);
  }
}

// Cuenta Lunes..Viernes marcados en el calendario y actualiza los inputs de TOTAL DÍAS
function sincronizarCalendarioATabla() {
  const conteo = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

  fechasSeleccionadas.forEach((iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    const diaSem = new Date(y, m - 1, d).getDay();
    if (conteo[diaSem] !== undefined) {
      conteo[diaSem]++;
    }
  });

  document.querySelectorAll(".fila-recreo").forEach((fila) => {
    const idx = Number(fila.dataset.diaIdx);
    fila.querySelector(".dias").value = conteo[idx];
  });

  recalcularTotales();
}

function recalcularTotales() {
  let totalRecreos = 0;

  document.querySelectorAll(".fila-recreo").forEach((fila) => {
    const dias = parseFloat(fila.querySelector(".dias").value) || 0;
    const costo = parseFloat(fila.querySelector(".costo").value) || 0;
    const subtotal = dias * costo;
    fila.querySelector(".subtotal-dia").textContent = formatearNumero(subtotal);
    totalRecreos += subtotal;
  });

  let totalFotocopias = 0;
  document.querySelectorAll(".monto-fotocopia").forEach((input) => {
    totalFotocopias += parseFloat(input.value) || 0;
  });

  const subtotalGeneral = totalRecreos + totalFotocopias;
  const descuento = parseFloat(document.getElementById("descuento-pasanaku").value) || 0;
  const totalFinal = subtotalGeneral - descuento;

  document.getElementById("total-recreos").textContent = formatearNumero(totalRecreos);
  document.getElementById("total-fotocopias").textContent = formatearNumero(totalFotocopias);
  document.getElementById("subtotal-general").textContent = formatearNumero(subtotalGeneral);
  document.getElementById("total-final").textContent = formatearNumero(totalFinal);
}

function agregarFilaFotocopia(descripcion = "", monto = 0) {
  const tbody = document.getElementById("lista-fotocopias");
  const tr = document.createElement("tr");
  tr.className = "fila-fotocopia";
  tr.innerHTML = `
    <td><input type="text" class="desc-gasto" value="${descripcion}" placeholder="Descripción del gasto..."></td>
    <td class="col-monto">
      <input type="number" class="monto-fotocopia" value="${monto}" min="0" step="0.5">
      <button type="button" class="btn-eliminar" title="Eliminar fila">×</button>
    </td>
  `;
  tbody.appendChild(tr);
}

async function cargarMes(mesStr) {
  const resp = await fetch(`/api/mes/${mesStr}`);
  const data = await resp.json();

  fechasSeleccionadas = new Set(data.fechas_seleccionadas || []);
  renderizarCalendario(mesStr);

  const filas = document.querySelectorAll(".fila-recreo");
  data.recreos.forEach((item, i) => {
    if (filas[i]) {
      filas[i].querySelector(".dias").value = item.dias;
      filas[i].querySelector(".costo").value = item.costo;
    }
  });

  const tbodyFotocopias = document.getElementById("lista-fotocopias");
  tbodyFotocopias.innerHTML = "";
  (data.fotocopias || []).forEach((f) => agregarFilaFotocopia(f.descripcion, f.monto));

  document.getElementById("descuento-pasanaku").value = data.descuento_pasanaku ?? 0;
  recalcularTotales();
}

// Eventos
document.getElementById("selector-mes").addEventListener("change", (e) => {
  if (e.target.value) {
    document.getElementById("estado-guardado").textContent = "";
    cargarMes(e.target.value);
  }
});

document.getElementById("btn-marcar-habiles").addEventListener("click", () => {
  const mesStr = document.getElementById("selector-mes").value;
  const [anio, mes] = mesStr.split("-").map(Number);
  const diasEnMes = new Date(anio, mes, 0).getDate();

  fechasSeleccionadas.clear();
  for (let dia = 1; dia <= diasEnMes; dia++) {
    const d = new Date(anio, mes - 1, dia).getDay();
    if (d >= 1 && d <= 5) {
      fechasSeleccionadas.add(`${anio}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`);
    }
  }
  renderizarCalendario(mesStr);
  sincronizarCalendarioATabla();
});

document.getElementById("btn-limpiar-cal").addEventListener("click", () => {
  const mesStr = document.getElementById("selector-mes").value;
  fechasSeleccionadas.clear();
  renderizarCalendario(mesStr);
  sincronizarCalendarioATabla();
});

document.addEventListener("input", (e) => {
  if (e.target.id !== "selector-mes") {
    recalcularTotales();
  }
});

document.getElementById("btn-agregar").addEventListener("click", () => {
  agregarFilaFotocopia("", 0);
  recalcularTotales();
});

document.getElementById("lista-fotocopias").addEventListener("click", (e) => {
  if (e.target.classList.contains("btn-eliminar")) {
    e.target.closest("tr").remove();
    recalcularTotales();
  }
});

document.getElementById("btn-guardar").addEventListener("click", async () => {
  const mesStr = document.getElementById("selector-mes").value;
  const estado = document.getElementById("estado-guardado");
  estado.textContent = "Guardando...";

  const recreos = [];
  document.querySelectorAll(".fila-recreo").forEach((fila) => {
    recreos.push({
      dia: fila.querySelector(".dia-nombre").textContent.trim(),
      dias: parseFloat(fila.querySelector(".dias").value) || 0,
      costo: parseFloat(fila.querySelector(".costo").value) || 0,
    });
  });

  const fotocopias = [];
  document.querySelectorAll(".fila-fotocopia").forEach((fila) => {
    fotocopias.push({
      descripcion: fila.querySelector(".desc-gasto").value.trim(),
      monto: parseFloat(fila.querySelector(".monto-fotocopia").value) || 0,
    });
  });

  const payload = {
    fechas_seleccionadas: Array.from(fechasSeleccionadas),
    recreos,
    fotocopias,
    descuento_pasanaku: parseFloat(document.getElementById("descuento-pasanaku").value) || 0,
  };

  const resp = await fetch(`/api/mes/${mesStr}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const res = await resp.json();
  estado.textContent = res.ok ? `Guardado (${mesStr})` : "Error al guardar";
});

// Inicializar con el mes actual
cargarMes(document.getElementById("selector-mes").value);