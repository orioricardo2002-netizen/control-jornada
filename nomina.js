document.addEventListener("DOMContentLoaded", () => {
    const SUPABASE_URL = "https://dpdlcrechuymojbdbtoi.supabase.co";
    const SUPABASE_KEY = "sb_publishable_hVtiEaNhrljcdvlwGVevQg_Dn1jn5pd";
    const STORAGE_JORNADAS = "jornadasPorPeriodo";
    const STORAGE_NOMINA_CONFIG = "nominaConfigLaboral";
    const STORAGE_NOMINAS = "nominasPorPeriodo";
    const supabaseNomina = window.supabase
        ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
        : null;

    const btnNomina = document.getElementById("btnNomina");
    const modulo = document.getElementById("nominaModulo");
    const btnCerrar = document.getElementById("btnCerrarNomina");
    const btnCargarJornada = document.getElementById("btnNominaCargarJornada");
    const btnCalcular = document.getElementById("btnNominaCalcular");
    const btnGuardar = document.getElementById("btnNominaGuardar");
    const btnPrevisualizar = document.getElementById("btnNominaPrevisualizar");
    const btnPdf = document.getElementById("btnNominaPdf");
    const btnImprimir = document.getElementById("btnNominaImprimir");
    const formulario = document.getElementById("nominaFormulario");
    const resumen = document.getElementById("nominaResumenCalculo");
    const avisos = document.getElementById("nominaAvisos");
    const previewWrap = document.getElementById("nominaPreviewWrap");
    const preview = document.getElementById("nominaPreview");
    const periodoMes = document.getElementById("periodoMes");
    const periodoAnio = document.getElementById("periodoAnio");

    if (!btnNomina || !modulo || !formulario) return;

    let config = cargarConfig();
    let jornadaPeriodo = null;
    let ultimoCalculo = null;

    renderFormulario();

    btnNomina.addEventListener("click", async () => {
        modulo.hidden = !modulo.hidden;
        if (!modulo.hidden) {
            await cargarConfigNube();
            cargarDatosJornada();
            if (!(await cargarNominaGuardada())) {
                config = limpiarDatosPeriodo(cargarConfig());
                renderFormulario();
                ultimoCalculo = null;
                resumen.innerHTML = "";
                preview.innerHTML = "";
                previewWrap.hidden = true;
                avisar(`Periodo ${obtenerPeriodoSeleccionado()} sin nómina guardada. Pulsa "Calcular nómina" para crearla.`);
            }
            modulo.scrollIntoView({ behavior: "smooth", block: "start" });
        }
    });

    btnCerrar.addEventListener("click", () => {
        modulo.hidden = true;
    });

    btnCargarJornada.addEventListener("click", () => {
        cargarDatosJornada(true);
    });

    btnCalcular.addEventListener("click", () => {
        calcularYMostrar(true);
    });

    btnGuardar.addEventListener("click", async () => {
        await guardarNominaActual();
    });

    btnPrevisualizar?.addEventListener("click", () => {
        mostrarPreviewNomina(true);
    });

    btnPdf?.addEventListener("click", () => {
        imprimirNomina();
    });

    btnImprimir?.addEventListener("click", () => {
        imprimirNomina();
    });

    formulario.addEventListener("input", evento => {
        const campo = evento.target;
        if (!campo?.name) return;

        actualizarConfigDesdeFormulario();
        guardarConfig(config);
    });

    periodoMes?.addEventListener("change", cambiarPeriodoNomina);
    periodoAnio?.addEventListener("change", cambiarPeriodoNomina);

    function configInicial() {
        return {
            salarioDiario: 46.51,
            antiguedadPorcentaje: 15,
            valorHoraExtra: 14,
            horasExtraNominaNormal: 6,
            horasExtraNominaDiciembre: 8,
            irpfPorcentaje: 16,
            valorPernocta: 30,
            complementoPersonal: 150,
            complementoPersonalActivo: true,
            plusAsistenciaActivo: true,
            plusConvenio: 35.83,
            aCuentaConvenio: 13,
            plusAsistenciaDia: 5,
            seguroConvenio: 3.43,
            salariosEspecie: 3.43,
            pagasExtrasMensual: 134.83,
            anticipos: 0,
            otrasDeducciones: 0,
            ingresosAdicionalesDescripcion: "",
            ingresosAdicionalesImporte: 0,
            tiposTrabajador: {
                contingenciasComunes: 4.7,
                mei: 0.15,
                desempleo: 1.55,
                formacion: 0.1,
                horasExtraFuerzaMayor: 0,
                restoHorasExtra: 4.7
            },
            tiposEmpresa: {
                contingenciasComunes: 23.6,
                mei: 0.75,
                atEpIt: 3.35,
                atEpIms: 3.35,
                desempleo: 5.5,
                formacion: 0.6,
                fogasa: 0.2,
                restoHorasExtra: 23.6
            },
            empresa: {
                codigo: "4170",
                nombre: "GRÚAS GONZÁLEZ E HIJOS S.L.",
                domicilio: "CL ALEMANIA, 1.",
                municipio: "LOGROÑO",
                cif: "B26308569",
                ccc: "26/1018207/34"
            },
            trabajador: {
                codigo: "10",
                nombre: "ORIO YANGÜELA, RICARDO",
                nif: "16635902W",
                naf: "26/1012794449",
                categoria: "CONDUCTOR MECÁNICO",
                grupoCotizacion: "8",
                antiguedad: "18/06/2007"
            },
            incidencias: {
                tipo: "sin",
                tipoIt: "comun",
                itInicio: "",
                itFin: "",
                diasTrabajadosManual: "",
                diasCobrados: "",
                diasEnfermedad: "",
                prestacionEnfermedad: 0,
                complementoIt: 0,
                baseIt: 0,
                observaciones: ""
            }
        };
    }

    function cargarConfig() {
        const base = configInicial();
        try {
            return normalizarConfigNomina(combinarProfundo(base, JSON.parse(localStorage.getItem(STORAGE_NOMINA_CONFIG) || "{}")));
        } catch {
            return base;
        }
    }

    function normalizarConfigNomina(valor) {
        [
            ["salarioDiario", 500],
            ["valorHoraExtra", 200],
            ["valorPernocta", 500],
            ["complementoPersonal", 5000],
            ["plusConvenio", 500],
            ["aCuentaConvenio", 500],
            ["plusAsistenciaDia", 100],
            ["seguroConvenio", 100],
            ["salariosEspecie", 100],
            ["pagasExtrasMensual", 5000],
            ["anticipos", 50000],
            ["otrasDeducciones", 50000],
            ["ingresosAdicionalesImporte", 50000],
            ["incidencias.prestacionEnfermedad", 50000],
            ["incidencias.complementoIt", 50000],
            ["incidencias.baseIt", 100000]
        ].forEach(([ruta, limite]) => {
            const actual = leerRuta(valor, ruta);
            if (typeof actual === "number" && Math.abs(actual) >= limite) {
                escribirRuta(valor, ruta, redondear(actual / 100));
            }
        });
        return valor;
    }

    function guardarConfig(valor) {
        localStorage.setItem(STORAGE_NOMINA_CONFIG, JSON.stringify(configuracionGlobalNomina(valor)));
    }

    function configuracionGlobalNomina(valor) {
        const salida = combinarProfundo(configInicial(), valor);
        limpiarDatosPeriodo(salida);
        return salida;
    }

    function limpiarDatosPeriodo(valor) {
        valor.ingresosAdicionalesDescripcion = "";
        valor.ingresosAdicionalesImporte = 0;
        valor.anticipos = 0;
        valor.otrasDeducciones = 0;
        valor.incidencias = combinarProfundo(configInicial().incidencias, {});
        return valor;
    }

    function combinarProfundo(base, extra) {
        const salida = Array.isArray(base) ? [...base] : { ...base };
        Object.entries(extra || {}).forEach(([clave, valor]) => {
            if (valor && typeof valor === "object" && !Array.isArray(valor) && base[clave] && typeof base[clave] === "object") {
                salida[clave] = combinarProfundo(base[clave], valor);
            } else {
                salida[clave] = valor;
            }
        });
        return salida;
    }

    function renderFormulario() {
        formulario.innerHTML = `
            ${bloque("Datos de empresa", [
                campoTexto("empresa.codigo", "Código empresa"),
                campoTexto("empresa.nombre", "Empresa"),
                campoTexto("empresa.domicilio", "Domicilio"),
                campoTexto("empresa.municipio", "Municipio"),
                campoTexto("empresa.cif", "CIF"),
                campoTexto("empresa.ccc", "Código cuenta cotización")
            ])}
            ${bloque("Datos del trabajador", [
                campoTexto("trabajador.codigo", "Código trabajador"),
                campoTexto("trabajador.nombre", "Apellidos y nombre"),
                campoTexto("trabajador.nif", "NIF"),
                campoTexto("trabajador.naf", "Nº afiliación S.S."),
                campoTexto("trabajador.categoria", "Categoría"),
                campoTexto("trabajador.grupoCotizacion", "Grupo cotización"),
                campoTexto("trabajador.antiguedad", "Fecha antigüedad")
            ])}
            ${bloque("Configuración de nómina", [
                campoNumero("salarioDiario", "Salario diario €"),
                campoNumero("antiguedadPorcentaje", "Antigüedad %"),
                campoNumero("valorHoraExtra", "Valor hora extra €"),
                campoNumero("horasExtraNominaNormal", "Horas extra nómina enero-noviembre"),
                campoNumero("horasExtraNominaDiciembre", "Horas extra nómina diciembre"),
                campoNumero("irpfPorcentaje", "IRPF %"),
                campoNumero("valorPernocta", "Valor pernocta €"),
                campoNumero("plusAsistenciaDia", "Plus asistencia €/día"),
                campoCheckbox("plusAsistenciaActivo", "Plus asistencia activo"),
                campoNumero("complementoPersonal", "Complemento personal €"),
                campoCheckbox("complementoPersonalActivo", "Complemento personal activo"),
                campoNumero("plusConvenio", "Plus convenio €"),
                campoNumero("aCuentaConvenio", "A CTA convenio €"),
                campoNumero("seguroConvenio", "Seguro convenio €"),
                campoNumero("salariosEspecie", "Salarios especie €"),
                campoNumero("pagasExtrasMensual", "Pagas extras mensual €")
            ])}
            ${bloque("Tipos trabajador", [
                campoNumero("tiposTrabajador.contingenciasComunes", "Contingencias comunes %"),
                campoNumero("tiposTrabajador.mei", "M.E.I. %"),
                campoNumero("tiposTrabajador.desempleo", "Desempleo %"),
                campoNumero("tiposTrabajador.formacion", "Formación profesional %"),
                campoNumero("tiposTrabajador.horasExtraFuerzaMayor", "Horas extra fuerza mayor %"),
                campoNumero("tiposTrabajador.restoHorasExtra", "Resto horas extra %")
            ])}
            ${bloque("Tipos empresa", [
                campoNumero("tiposEmpresa.contingenciasComunes", "Contingencias comunes %"),
                campoNumero("tiposEmpresa.mei", "M.E.I. %"),
                campoNumero("tiposEmpresa.atEpIt", "AT y EP IT %"),
                campoNumero("tiposEmpresa.atEpIms", "AT y EP IMS %"),
                campoNumero("tiposEmpresa.desempleo", "Desempleo %"),
                campoNumero("tiposEmpresa.formacion", "Formación profesional %"),
                campoNumero("tiposEmpresa.fogasa", "FOGASA %"),
                campoNumero("tiposEmpresa.restoHorasExtra", "Resto horas extra empresa %")
            ])}
            ${bloque("Incidencias", [
                campoSelect("incidencias.tipo", "Incidencia", [["sin", "Sin incidencias"], ["it", "Incapacidad temporal"]]),
                campoSelect("incidencias.tipoIt", "Tipo de IT", [["comun", "Enfermedad común"], ["laboral", "IT laboral"]]),
                campoTexto("incidencias.itInicio", "Fecha inicio IT"),
                campoTexto("incidencias.itFin", "Fecha fin IT"),
                campoNumero("incidencias.diasTrabajadosManual", "Días trabajados"),
                campoNumero("incidencias.diasCobrados", "Días cobrados"),
                campoNumero("incidencias.diasEnfermedad", "Días enfermedad"),
                campoNumero("incidencias.prestacionEnfermedad", "Prestación enfermedad €"),
                campoNumero("incidencias.complementoIt", "Complemento IT €"),
                campoNumero("incidencias.baseIt", "Base IT €"),
                campoTexto("incidencias.observaciones", "Observaciones IT")
            ])}
            ${bloque("Ingresos adicionales", [
                campoTexto("ingresosAdicionalesDescripcion", "Descripción"),
                campoNumero("ingresosAdicionalesImporte", "Importe ingresos adicionales €"),
                campoNumero("anticipos", "Anticipos €"),
                campoNumero("otrasDeducciones", "Otras deducciones €")
            ])}
        `;
    }
    function bloque(titulo, campos) {
        return `<fieldset class="nominaBloque"><h3>${titulo}</h3><div class="nominaCampos">${campos.join("")}</div></fieldset>`;
    }

    function campoTexto(nombre, etiqueta) {
        return campoBase(nombre, etiqueta, "text");
    }

    function campoNumero(nombre, etiqueta) {
        return campoBase(nombre, etiqueta, "number", 'step="0.01"');
    }

    function campoCheckbox(nombre, etiqueta) {
        const checked = leerRuta(config, nombre) ? "checked" : "";
        return `<div class="nominaCampo"><label><input type="checkbox" name="${nombre}" ${checked}> ${etiqueta}</label></div>`;
    }

    function campoSelect(nombre, etiqueta, opciones) {
        const valor = String(leerRuta(config, nombre) ?? "");
        return `<div class="nominaCampo"><label for="nomina-${nombre}">${etiqueta}</label><select id="nomina-${nombre}" name="${nombre}">
            ${opciones.map(([value, texto]) => `<option value="${value}" ${value === valor ? "selected" : ""}>${texto}</option>`).join("")}
        </select></div>`;
    }

    function campoBase(nombre, etiqueta, tipo, extra = "") {
        const valor = leerRuta(config, nombre) ?? "";
        return `<div class="nominaCampo"><label for="nomina-${nombre}">${etiqueta}</label><input id="nomina-${nombre}" name="${nombre}" type="${tipo}" value="${escaparHtml(valor)}" ${extra}></div>`;
    }

    function leerRuta(objeto, ruta) {
        return ruta.split(".").reduce((valor, clave) => valor?.[clave], objeto);
    }

    function escribirRuta(objeto, ruta, valor) {
        const partes = ruta.split(".");
        const ultima = partes.pop();
        const destino = partes.reduce((actual, clave) => {
            actual[clave] = actual[clave] || {};
            return actual[clave];
        }, objeto);
        destino[ultima] = valor;
    }

    function actualizarConfigDesdeFormulario() {
        const siguiente = configInicial();
        formulario.querySelectorAll("[name]").forEach(campo => {
            const nombre = campo.name;
            let valor = campo.type === "checkbox" ? campo.checked : campo.value;
            if (campo.type === "number") {
                valor = valor === "" ? "" : numero(valor);
            }
            escribirRuta(siguiente, nombre, valor);
        });
        config = combinarProfundo(config, siguiente);
    }

    function cargarDatosJornada(mostrarAviso = false) {
        const periodo = obtenerPeriodoSeleccionado();
        jornadaPeriodo = leerJornadaPeriodo(periodo);

        if (mostrarAviso) {
            avisar(jornadaPeriodo.datos.length
                ? `Datos de jornada cargados para ${periodo}.`
                : `No hay datos de jornada guardados para ${periodo}.`);
        }

        return jornadaPeriodo;
    }

    function leerJornadaPeriodo(periodo) {
        const mapa = leerJson(STORAGE_JORNADAS, {});
        const entrada = mapa[periodo] || {};
        const datos = Array.isArray(entrada.datos) ? entrada.datos : [];

        let totalMinutosExtras = 0;
        let totalDietas = 0;
        let totalPernoctas = 0;
        let totalPernoctasImporte = 0;
        let diasTrabajados = 0;
        const incompletos = [];

        datos.forEach(dia => {
            const totalMinutos = minutosDia(dia);
            const pernocta = numero(dia.pernocta);
            if (totalMinutos > 0) diasTrabajados++;
            totalMinutosExtras += minutosExtraNomina(totalMinutos);
            totalDietas += numero(dia.dieta);
            if (pernocta > 1) {
                totalPernoctasImporte += pernocta;
            } else {
                totalPernoctas += pernocta;
            }

            const tieneAlgunaHora = ["entradaM", "salidaM", "entradaT", "salidaT"].some(campo => dia[campo]);
            const tieneTramoCompleto = (dia.entradaM && dia.salidaM) || (dia.entradaT && dia.salidaT) || (dia.entradaM && dia.salidaT);
            if (tieneAlgunaHora && !tieneTramoCompleto) {
                incompletos.push(dia.fecha);
            }
        });

        return {
            periodo,
            datos,
            diasTrabajados,
            totalHorasExtras: redondear(totalMinutosExtras / 60),
            totalDietas: redondear(totalDietas),
            totalPernoctas: redondear(totalPernoctas),
            totalPernoctasImporte: redondear(totalPernoctasImporte),
            incompletos
        };
    }

    function minutosDia(dia) {
        if (dia.entradaM && dia.salidaT && !dia.salidaM && !dia.entradaT) {
            return diferenciaMinutos(dia.entradaM, dia.salidaT);
        }
        return diferenciaMinutos(dia.entradaM, dia.salidaM) + diferenciaMinutos(dia.entradaT, dia.salidaT);
    }

    function minutosExtraNomina(totalMinutos) {
        const exceso = totalMinutos - 480;
        if (exceso < 10) return 0;
        return Math.floor((exceso + 20) / 30) * 30;
    }

    function diferenciaMinutos(inicio, fin) {
        if (!inicio || !fin) return 0;
        const [h1, m1] = inicio.split(":").map(Number);
        const [h2, m2] = fin.split(":").map(Number);
        return Math.max(0, (h2 * 60 + m2) - (h1 * 60 + m1));
    }

    function calcularNomina() {
        actualizarConfigDesdeFormulario();
        const periodo = obtenerPeriodoSeleccionado();
        const jornada = jornadaPeriodo?.periodo === periodo ? jornadaPeriodo : leerJornadaPeriodo(periodo);
        const [anio, mes] = periodo.split("-").map(Number);
        const diasNaturales = new Date(anio, mes, 0).getDate();
        const horasIniciales = mes === 12 ? numero(config.horasExtraNominaDiciembre) : numero(config.horasExtraNominaNormal);
        const horasRegistradas = numero(jornada.totalHorasExtras);
        const horasEnNomina = Math.min(horasRegistradas, horasIniciales);
        const horasArticulo11 = Math.max(0, horasRegistradas - horasIniciales);

        const salarioBase = redondear(diasNaturales * numero(config.salarioDiario));
        const antiguedad = redondear(salarioBase * numero(config.antiguedadPorcentaje) / 100);
        const horasExtraImporte = redondear(horasEnNomina * numero(config.valorHoraExtra));
        const articulo11 = redondear(horasArticulo11 * numero(config.valorHoraExtra));
        const diasTrabajados = valorManual(config.incidencias.diasTrabajadosManual, jornada.diasTrabajados);
        const dietasAuto = redondear(jornada.totalDietas + jornada.totalPernoctasImporte + (jornada.totalPernoctas * numero(config.valorPernocta)));
        const dietas = dietasAuto;
        const ingresosAdicionales = redondear(numero(config.ingresosAdicionalesImporte));
        const plusAsistencia = config.plusAsistenciaActivo ? redondear(diasTrabajados * numero(config.plusAsistenciaDia)) : 0;
        const complementoPersonal = config.complementoPersonalActivo ? numero(config.complementoPersonal) : 0;
        const pagasExtras = redondear(numero(config.pagasExtrasMensual));
        const prestacionEnfermedad = numero(config.incidencias.prestacionEnfermedad);
        const complementoIt = numero(config.incidencias.complementoIt);

        const devengosSalariales = {
            salarioBase,
            horasExtraImporte,
            pagasExtras,
            salariosEspecie: numero(config.salariosEspecie),
            antiguedad,
            complementoPersonal,
            articulo11,
            plusConvenio: numero(config.plusConvenio),
            aCuentaConvenio: numero(config.aCuentaConvenio),
            plusAsistencia,
            seguroConvenio: numero(config.seguroConvenio),
            prestacionEnfermedad,
            complementoIt
        };
        const totalSalarial = redondear(suma([
            devengosSalariales.salarioBase,
            devengosSalariales.horasExtraImporte,
            devengosSalariales.pagasExtras,
            devengosSalariales.salariosEspecie,
            devengosSalariales.antiguedad,
            devengosSalariales.complementoPersonal,
            devengosSalariales.articulo11,
            devengosSalariales.plusConvenio,
            devengosSalariales.aCuentaConvenio,
            devengosSalariales.plusAsistencia,
            devengosSalariales.prestacionEnfermedad,
            devengosSalariales.complementoIt
        ]));
        const totalNoSalarial = redondear(dietas + ingresosAdicionales);
        const totalDevengado = redondear(totalSalarial + totalNoSalarial);

        const remuneracionMensualAuto = redondear(totalSalarial - pagasExtras - numero(config.salariosEspecie) - prestacionEnfermedad - complementoIt);
        const prorrataBasesAuto = redondear(pagasExtras * 2.0165);
        const baseIt = numero(config.incidencias.baseIt);
        const remuneracionMensual = remuneracionMensualAuto;
        const prorrataBases = prorrataBasesAuto;
        const baseCcAuto = redondear(remuneracionMensual + prorrataBases + baseIt);
        const baseCpAuto = redondear(baseCcAuto + horasExtraImporte);
        const baseIrpfAuto = redondear(totalDevengado - dietas - ingresosAdicionales - numero(config.salariosEspecie));
        const baseCc = baseCcAuto;
        const baseCp = baseCpAuto;
        const baseIrpf = baseIrpfAuto;

        const aportaciones = {
            contingenciasComunes: redondear(baseCc * numero(config.tiposTrabajador.contingenciasComunes) / 100),
            mei: redondear(baseCc * numero(config.tiposTrabajador.mei) / 100),
            desempleo: redondear(baseCp * numero(config.tiposTrabajador.desempleo) / 100),
            formacion: redondear(baseCp * numero(config.tiposTrabajador.formacion) / 100),
            horasExtraFuerzaMayor: redondear(0 * numero(config.tiposTrabajador.horasExtraFuerzaMayor) / 100),
            restoHorasExtra: redondear(horasExtraImporte * numero(config.tiposTrabajador.restoHorasExtra) / 100)
        };
        const totalAportaciones = redondear(suma(Object.values(aportaciones)));
        const irpfImporte = redondear(baseIrpf * numero(config.irpfPorcentaje) / 100);
        const valorProductosEspecie = numero(config.salariosEspecie);
        const totalDeducir = redondear(totalAportaciones + irpfImporte + numero(config.anticipos) + valorProductosEspecie + numero(config.otrasDeducciones));
        const liquido = redondear(totalDevengado - totalDeducir);

        const empresa = {
            contingenciasComunes: redondear(baseCc * numero(config.tiposEmpresa.contingenciasComunes) / 100),
            mei: redondear(baseCc * numero(config.tiposEmpresa.mei) / 100),
            atEp: redondear(baseCp * (numero(config.tiposEmpresa.atEpIt) + numero(config.tiposEmpresa.atEpIms)) / 100),
            desempleo: redondear(baseCp * numero(config.tiposEmpresa.desempleo) / 100),
            formacion: redondear(baseCp * numero(config.tiposEmpresa.formacion) / 100),
            fogasa: redondear(baseCp * numero(config.tiposEmpresa.fogasa) / 100),
            restoHorasExtra: redondear(horasExtraImporte * numero(config.tiposEmpresa.restoHorasExtra) / 100)
        };
        empresa.total = redondear(suma(Object.values(empresa)));

        return {
            periodo,
            anio,
            mes,
            diasNaturales,
            jornada,
            horasRegistradas,
            horasEnNomina,
            horasArticulo11,
            dietasAuto,
            dietas,
            ingresosAdicionales,
            devengosSalariales,
            totalSalarial,
            totalNoSalarial,
            totalDevengado,
            bases: {
                remuneracionMensual,
                prorrataBases,
                baseIt,
                baseCc,
                baseCp,
                baseIrpf
            },
            aportaciones,
            totalAportaciones,
            irpfImporte,
            valorProductosEspecie,
            totalDeducir,
            liquido,
            empresa,
            advertencias: advertencias(jornada)
        };
    }

    function calcularYMostrar(mostrarAviso = false) {
        ultimoCalculo = calcularNomina();
        renderResumen(ultimoCalculo);
        if (mostrarAviso) avisar("Nómina calculada. Revisa advertencias antes de generar la plantilla oficial.");
    }

    function renderResumen(calculo) {
        const filas = [
            ["Periodo", calculo.periodo],
            ["Días naturales", calculo.diasNaturales],
            ["Días trabajados", calculo.jornada.diasTrabajados],
            ["Horas extra registradas", calculo.horasRegistradas.toFixed(2).replace(".", ",")],
            ["Dietas + pernoctas", euros(calculo.dietas)],
            ["Ingresos adicionales", euros(calculo.ingresosAdicionales)],
            ["Salario base", euros(calculo.devengosSalariales.salarioBase)],
            ["Pagas extras", euros(calculo.devengosSalariales.pagasExtras)],
            ["Antigüedad", euros(calculo.devengosSalariales.antiguedad)],
            ["Plus convenio", euros(calculo.devengosSalariales.plusConvenio)],
            ["A CTA Convenio", euros(calculo.devengosSalariales.aCuentaConvenio)],
            ["Salarios especie", euros(calculo.devengosSalariales.salariosEspecie)],
            ["Horas extraordinarias", euros(calculo.devengosSalariales.horasExtraImporte)],
            ["Artículo 11 convenio", euros(calculo.devengosSalariales.articulo11)],
            ["Complemento personal", euros(calculo.devengosSalariales.complementoPersonal)],
            ["Plus asistencia", euros(calculo.devengosSalariales.plusAsistencia)],
            ["A. Total devengado", euros(calculo.totalDevengado), true],
            ["Total aportaciones", euros(calculo.totalAportaciones)],
            ["IRPF", euros(calculo.irpfImporte)],
            ["B. Total a deducir", euros(calculo.totalDeducir), true],
            ["Líquido a percibir", euros(calculo.liquido), true]
        ];

        resumen.innerHTML = `
            <table class="nominaResumenTabla">
                <tbody>
                    ${filas.map(([k, v, total]) => `<tr class="${total ? "nominaTotalLinea" : ""}"><td>${k}</td><td>${v}</td></tr>`).join("")}
                </tbody>
            </table>
        `;

        avisar(calculo.advertencias.join("\n"));
    }

    async function guardarNominaActual() {
        if (!ultimoCalculo) {
            calcularYMostrar();
        }

        const registro = {
            periodo: ultimoCalculo.periodo,
            config,
            jornada: ultimoCalculo.jornada,
            calculo: ultimoCalculo,
            guardadoEn: new Date().toISOString()
        };

        guardarNominaLocal(registro);
        guardarConfig(config);
        const guardadaEnNube = await guardarNominaEnNube(registro);
        await guardarConfigNube();

        avisar(guardadaEnNube
            ? `Nómina ${ultimoCalculo.periodo} guardada y sincronizada en la nube.`
            : `Nómina ${ultimoCalculo.periodo} guardada en este dispositivo. No se pudo sincronizar la nómina en la nube.`);
    }

    function guardarNominaLocal(registro) {
        const mapa = leerJson(STORAGE_NOMINAS, {});
        mapa[registro.periodo] = registro;
        localStorage.setItem(STORAGE_NOMINAS, JSON.stringify(mapa));
    }

    async function cargarNominaGuardada() {
        const periodo = obtenerPeriodoSeleccionado();
        const registroNube = await cargarNominaDesdeNube(periodo);
        const mapa = leerJson(STORAGE_NOMINAS, {});
        const registro = registroNube || mapa[periodo];
        if (!registro?.config) return false;

        if (registroNube) {
            guardarNominaLocal(registroNube);
        }

        config = normalizarConfigNomina(combinarProfundo(configInicial(), registro.config));
        renderFormulario();
        jornadaPeriodo = registro.jornada?.periodo === periodo
            ? registro.jornada
            : leerJornadaPeriodo(periodo);
        ultimoCalculo = calcularNomina();
        renderResumen(ultimoCalculo);
        return true;
    }

    async function cambiarPeriodoNomina() {
        if (modulo.hidden) return;

        await cargarConfigNube();
        cargarDatosJornada(false);
        const cargada = await cargarNominaGuardada();

        if (cargada) {
            if (ultimoCalculo) {
                preview.innerHTML = renderNominaOficial(ultimoCalculo);
                previewWrap.hidden = true;
            }
            avisar(`Nómina guardada del periodo ${obtenerPeriodoSeleccionado()} cargada.`);
            return;
        }

        config = limpiarDatosPeriodo(cargarConfig());
        renderFormulario();
        ultimoCalculo = null;
        resumen.innerHTML = "";
        preview.innerHTML = "";
        previewWrap.hidden = true;
        avisar(`Periodo ${obtenerPeriodoSeleccionado()} sin nómina guardada. Datos de nómina en blanco.`);
    }

    async function obtenerUsuarioNomina() {
        if (!supabaseNomina) return null;
        const { data, error } = await supabaseNomina.auth.getSession();
        if (error) return null;
        return data?.session?.user || null;
    }

    async function cargarConfigNube() {
        const user = await obtenerUsuarioNomina();
        if (!user) return false;

        const { data, error } = await supabaseNomina
            .from("nomina_config")
            .select("config")
            .eq("user_id", user.id)
            .maybeSingle();

        if (error || !data?.config) return false;

        config = limpiarDatosPeriodo(normalizarConfigNomina(combinarProfundo(configInicial(), data.config)));
        localStorage.setItem(STORAGE_NOMINA_CONFIG, JSON.stringify(config));
        renderFormulario();
        return true;
    }

    async function guardarConfigNube() {
        const user = await obtenerUsuarioNomina();
        if (!user) return false;

        const { error } = await supabaseNomina
            .from("nomina_config")
            .upsert({
                user_id: user.id,
                config: configuracionGlobalNomina(config),
                updated_at: new Date().toISOString()
            }, {
                onConflict: "user_id"
            });

        return !error;
    }

    async function cargarNominaDesdeNube(periodo) {
        const user = await obtenerUsuarioNomina();
        if (!user || !periodo) return null;

        const { data, error } = await supabaseNomina
            .from("nominas")
            .select("periodo, config, jornada, calculo, guardado_en")
            .eq("user_id", user.id)
            .eq("periodo", periodo)
            .maybeSingle();

        if (error || !data) return null;

        return {
            periodo: data.periodo,
            config: data.config,
            jornada: data.jornada,
            calculo: data.calculo,
            guardadoEn: data.guardado_en
        };
    }

    async function guardarNominaEnNube(registro) {
        const user = await obtenerUsuarioNomina();
        if (!user || !registro?.periodo) return false;

        const { error } = await supabaseNomina
            .from("nominas")
            .upsert({
                user_id: user.id,
                periodo: registro.periodo,
                config: registro.config,
                jornada: registro.jornada,
                calculo: registro.calculo,
                guardado_en: registro.guardadoEn,
                updated_at: new Date().toISOString()
            }, {
                onConflict: "user_id,periodo"
            });

        return !error;
    }

    function mostrarPreviewNomina(mostrarAviso = false) {
        ultimoCalculo = calcularNomina();
        renderResumen(ultimoCalculo);
        preview.innerHTML = renderNominaOficial(ultimoCalculo);
        previewWrap.hidden = false;
        if (mostrarAviso) {
            avisar(`${ultimoCalculo.advertencias.join("\n")}${ultimoCalculo.advertencias.length ? "\n" : ""}Previsualización oficial generada.`);
            previewWrap.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        return ultimoCalculo;
    }

    async function imprimirNomina() {
        const ventanaImpresion = window.open("", "_blank");

        if (ventanaImpresion) {
            ventanaImpresion.document.open();
            ventanaImpresion.document.write(`<!doctype html><html lang="es"><head><meta charset="UTF-8"><title>Preparando n?mina</title></head><body>Preparando n?mina...</body></html>`);
            ventanaImpresion.document.close();
        }

        mostrarPreviewNomina(false);
        await guardarNominaActual();
        previewWrap.hidden = false;

        const nomina = preview.querySelector(".nominaOficial");
        if (!nomina) return;

        if (ventanaImpresion) {
            escribirDocumentoImpresionNomina(ventanaImpresion, nomina.outerHTML);
            return;
        }

        prepararRaizImpresionNomina();
        document.documentElement.classList.add("imprimiendoNomina");
        document.body.classList.add("imprimiendoNomina");
        const limpiar = () => {
            document.documentElement.classList.remove("imprimiendoNomina");
            document.body.classList.remove("imprimiendoNomina");
            document.getElementById("nominaPrintRoot")?.remove();
        };
        window.addEventListener("afterprint", limpiar, { once: true });
        setTimeout(() => {
            window.print();
            setTimeout(limpiar, 90000);
        }, 150);
    }

    function escribirDocumentoImpresionNomina(ventana, htmlNomina) {
        const cssVersion = document.querySelector('link[href^="nomina.css"]')?.getAttribute("href") || "nomina.css";
        ventana.document.open();
        ventana.document.write(`<!doctype html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>N?mina</title>
    <link rel="stylesheet" href="${cssVersion}">
    <style>${cssImpresionNominaAislada()}</style>
</head>
<body class="documentoNominaAislado">
    ${htmlNomina}
    <script>
        window.addEventListener('load', function(){
            setTimeout(function(){ window.print(); }, 350);
        });
    <\/script>
</body>
</html>`);
        ventana.document.close();
    }

    function cssImpresionNominaAislada() {
        return `
            html, body{
                margin:0 !important;
                padding:0 !important;
                background:white !important;
                width:100% !important;
                overflow:visible !important;
            }
            body.documentoNominaAislado{
                display:block !important;
            }
            .documentoNominaAislado .nominaOficial{
                width:188mm !important;
                max-width:188mm !important;
                min-height:auto !important;
                margin:0 auto !important;
                padding:0 !important;
                box-shadow:none !important;
                font-size:7.65pt !important;
                line-height:1.0 !important;
                overflow:visible !important;
                page-break-inside:avoid !important;
                break-inside:avoid !important;
            }
            .documentoNominaAislado .nominaLogo{height:13mm !important;margin-bottom:1.2mm !important;}
            .documentoNominaAislado .nominaLogoMarca{font-size:21pt !important;}
            .documentoNominaAislado .nominaLogoMarca small{font-size:8.2pt !important;}
            .documentoNominaAislado .nominaInfoLinea,
            .documentoNominaAislado .conceptoLinea,
            .documentoNominaAislado .deduccionLinea,
            .documentoNominaAislado .baseLinea{min-height:3.05mm !important;}
            .documentoNominaAislado .nominaTituloCaja span:first-child{font-size:8.1pt !important;padding:0.8mm 1.2mm !important;}
            .documentoNominaAislado .nominaTituloCaja span:last-child{font-size:6.1pt !important;}
            .documentoNominaAislado .nominaPeriodo{font-size:7.4pt !important;margin:0.7mm 0 !important;gap:0.7mm !important;}
            .documentoNominaAislado .nominaSeccionTitulo .azul,
            .documentoNominaAislado .nominaSeccionTitulo .totales,
            .documentoNominaAislado .nominaBasesTitulo{padding:0.85mm 1.1mm !important;font-size:7.5pt !important;}
            .documentoNominaAislado .nominaDevengos{min-height:64mm !important;}
            .documentoNominaAislado .nominaDeducciones{min-height:44mm !important;padding:1mm 1.3mm !important;}
            .documentoNominaAislado .deduccionDerecha{padding-top:2mm !important;}
            .documentoNominaAislado .nominaTotalesDeduccion{margin-top:1.8mm !important;}
            .documentoNominaAislado .nominaFirmaRecibi{margin-top:1.8mm !important;min-height:12mm !important;}
            .documentoNominaAislado .nominaBasesGrid{padding:1mm !important;gap:1mm !important;}
            .documentoNominaAislado .tablaEmpresa{font-size:6.85pt !important;}
            .documentoNominaAislado .tablaEmpresa th,
            .documentoNominaAislado .tablaEmpresa td{padding:0.25mm 0.5mm !important;}
            .documentoNominaAislado h4{font-size:7.7pt !important;margin:0 0 1mm !important;}
            .documentoNominaAislado .nominaSubtitulo{margin:0.8mm 0 !important;}
            @page{size:A4 portrait;margin:8mm 11mm;}
            @media print{
                html,body{margin:0 !important;padding:0 !important;}
                .nominaOficial{page-break-after:avoid !important;}
            }
        `;
    }

    function prepararRaizImpresionNomina() {
        document.getElementById("nominaPrintRoot")?.remove();
        const nomina = preview.querySelector(".nominaOficial");
        if (!nomina) return;

        const raiz = document.createElement("div");
        raiz.id = "nominaPrintRoot";
        raiz.appendChild(nomina.cloneNode(true));
        document.body.appendChild(raiz);
    }

    function renderNominaOficial(calculo) {
        const emp = config.empresa;
        const tra = config.trabajador;
        const periodo = periodoLiquidacionNomina(calculo);
        const dev = calculo.devengosSalariales;
        const ded = calculo.aportaciones;
        const bases = calculo.bases;
        const tiposT = config.tiposTrabajador;
        const tiposE = config.tiposEmpresa;
        const fechaNomina = `${periodo.diaFinal} de ${periodo.mesFinalNombre.toLowerCase()} de ${periodo.anio}`;

        return `
            <article class="nominaOficial" aria-label="Nómina oficial ${escaparHtml(calculo.periodo)}">
                <header class="nominaLogo">
                    <div class="nominaLogoMarca">GONZALEZ <small>GRUAS</small></div>
                </header>
                <section class="nominaTopGrid">
                    ${cajaDatos("EMPRESA", "INSCRIPCIÓN EMPRESA S.S.", [
                        ["Código", emp.codigo], ["Empresa", emp.nombre], ["Domicilio", emp.domicilio],
                        ["Municipio", emp.municipio], ["C.I.F.", emp.cif], ["Cta. cotización", emp.ccc]
                    ])}
                    ${cajaDatos("TRABAJADOR", "Nº AFILIACIÓN S.S.", [
                        ["Código", tra.codigo], ["Apellidos y nombre", tra.nombre], ["N.I.F.", tra.nif],
                        ["Nº afiliación", tra.naf], ["Categoría", tra.categoria],
                        ["Grupo cotización", tra.grupoCotizacion], ["Fecha antigüedad", tra.antiguedad]
                    ])}
                </section>
                <section class="nominaPeriodo">
                    <strong>Periodo de Liquidación</strong>
                    <span>Día ${periodo.diaInicial}</span><span>Mes ${periodo.mesInicialNombre}</span>
                    <span>Día ${periodo.diaFinal}</span><span>Mes ${periodo.mesFinalNombre}</span>
                    <span>Año ${periodo.anio}</span><span>Total días ${calculo.diasNaturales}</span>
                </section>
                <section class="nominaSeccionTitulo"><span class="azul">I. DEVENGOS</span><span></span><span class="totales">TOTALES</span></section>
                <section class="nominaDevengos">
                    <div class="nominaSalarial">
                        <h4>1. Percepciones salariales</h4>
                        ${conceptoLinea("Salario base", dev.salarioBase)}
                        ${conceptoLinea("Horas extraordinarias", dev.horasExtraImporte)}
                        ${conceptoLinea("Pagas extras", dev.pagasExtras)}
                        ${conceptoLinea("Salarios especie", dev.salariosEspecie)}
                        <p class="nominaSubtitulo">Complementos salariales</p>
                        ${conceptoLinea("ANTIGÜEDAD", dev.antiguedad)}
                        ${conceptoLinea("COMPLEMENTO PERSONAL", dev.complementoPersonal)}
                        ${conceptoLinea("ARTÍCULO 11 CONVENIO", dev.articulo11)}
                        ${conceptoLinea("PLUS CONVENIO", dev.plusConvenio)}
                        ${conceptoLinea("A CTA CONVENIO", dev.aCuentaConvenio)}
                        ${conceptoLinea("PLUS ASISTENCIA", dev.plusAsistencia)}
                        ${conceptoLinea("SEG. CONV.", dev.seguroConvenio)}
                    </div>
                    <div class="nominaNoSalarial">
                        <h4>2. Percepciones no salariales</h4>
                        <p class="nominaSubtitulo">Indemnizaciones o suplidos</p>
                        ${conceptoLinea("DIETAS", calculo.dietas)}
                        ${conceptoLinea("Quebranto de moneda", 0)}
                        ${conceptoLinea("Desgaste de herramientas", 0)}
                        <p class="nominaSubtitulo">Prestaciones e indemnizaciones de la Seguridad Social</p>
                        ${conceptoLinea("PRESTACIÓN ENFERMEDAD", dev.prestacionEnfermedad)}
                        ${conceptoLinea("COMPLEMENTO IT", dev.complementoIt)}
                        <p class="nominaSubtitulo">Indemnizaciones por traslados, suspensiones o despidos</p>
                        ${conceptoLinea("Traslados, suspensiones o despidos", 0)}
                        <p class="nominaSubtitulo">Otras percepciones no salariales</p>
                        ${conceptoLinea(config.ingresosAdicionalesDescripcion || "INGRESOS ADICIONALES", calculo.ingresosAdicionales)}
                    </div>
                    <div class="nominaTotalDevengado">
                        <span>A. TOTAL DEVENGADO</span><span class="cajaImporte">${importeNomina(calculo.totalDevengado)}</span>
                    </div>
                </section>
                <section class="nominaSeccionTitulo"><span class="azul">II. DEDUCCIONES</span><span></span><span class="totales">TOTALES</span></section>
                <section class="nominaDeducciones">
                    <div class="nominaDeduccionesGrid">
                        <div>
                            <h4>1. Aportación del trabajador a las cotizaciones a la S.S. y conceptos de recaudación conjunta</h4>
                            ${deduccionLinea("Contingencias comunes", bases.baseCc, tiposT.contingenciasComunes, ded.contingenciasComunes)}
                            ${deduccionLinea("M.E.I.", bases.baseCc, tiposT.mei, ded.mei)}
                            ${deduccionLinea("Desempleo", bases.baseCp, tiposT.desempleo, ded.desempleo)}
                            ${deduccionLinea("Formación profesional", bases.baseCp, tiposT.formacion, ded.formacion)}
                            ${deduccionLinea("Horas extras fuerza mayor", 0, tiposT.horasExtraFuerzaMayor, ded.horasExtraFuerzaMayor)}
                            ${deduccionLinea("Resto de horas extras", dev.horasExtraImporte, tiposT.restoHorasExtra, ded.restoHorasExtra)}
                        </div>
                        <div class="deduccionDerecha">
                            ${conceptoLinea("1.- TOTAL APORTACIONES", calculo.totalAportaciones)}
                            ${conceptoLinea(`2.- I.R.P.F. ${importePorcentaje(config.irpfPorcentaje)}`, calculo.irpfImporte)}
                            ${conceptoLinea("3.- Anticipos", config.anticipos)}
                            ${conceptoLinea("4.- Valor productos en especie", calculo.valorProductosEspecie)}
                            ${conceptoLinea("5.- Otras deducciones", config.otrasDeducciones)}
                            <div class="nominaTotalesDeduccion"><span>B. TOTAL A DEDUCIR (1+2+3+4+5)</span><span class="nominaCajaDerecha">${importeNomina(calculo.totalDeducir)}</span></div>
                            <div class="nominaTotalesDeduccion"><span>LÍQUIDO TOTAL A PERCIBIR (A-B)</span><span class="nominaCajaDerecha">${importeNomina(calculo.liquido)}</span></div>
                        </div>
                        <div></div>
                    </div>
                    <div class="nominaFirmaRecibi"><div>Firma y sello de la empresa</div><div class="derecha">RECIBÍ<br>En LOGROÑO, a ${fechaNomina}</div></div>
                    <div class="nominaBanco"><span>Banco:</span><span>C.C.C.:</span></div>
                </section>
                <section class="nominaBases">
                    <div class="nominaBasesTitulo">BASES COTIZACIÓN, CONCEPTOS RECAUDACIÓN CONJUNTA, BASE IRPF Y APORTACIÓN EMPRESA</div>
                    <div class="nominaBasesGrid">
                        <div>
                            ${baseLinea("Remuneración mensual", bases.remuneracionMensual)}
                            ${baseLinea("Prorrata pagas extraordinarias", bases.prorrataBases)}
                            ${baseLinea("Base incapacidad temporal", bases.baseIt)}
                            ${baseLinea("TOTAL", bases.baseCc)}
                        </div>
                        <table class="tablaEmpresa">
                            <thead><tr><th>CONCEPTO</th><th>BASE</th><th>TIPO</th><th>APORTACIÓN</th></tr></thead>
                            <tbody>
                                ${filaEmpresa("Base cotización contingencias comunes", bases.baseCc, tiposE.contingenciasComunes, calculo.empresa.contingenciasComunes)}
                                ${filaEmpresa("M.E.I.", bases.baseCc, tiposE.mei, calculo.empresa.mei)}
                                ${filaEmpresa("Base de contingencias profesionales", bases.baseCp, "", "")}
                                ${filaEmpresa("AT y EP", bases.baseCp, numero(tiposE.atEpIt) + numero(tiposE.atEpIms), calculo.empresa.atEp)}
                                ${filaEmpresa("Desempleo", bases.baseCp, tiposE.desempleo, calculo.empresa.desempleo)}
                                ${filaEmpresa("Formación profesional", bases.baseCp, tiposE.formacion, calculo.empresa.formacion)}
                                ${filaEmpresa("FOGASA", bases.baseCp, tiposE.fogasa, calculo.empresa.fogasa)}
                                ${filaEmpresa("Horas extras por fuerza mayor", 0, 0, 0)}
                                ${filaEmpresa("Resto de horas extras", dev.horasExtraImporte, tiposE.restoHorasExtra, calculo.empresa.restoHorasExtra)}
                                ${filaEmpresa("Base sujeta a retención del I.R.P.F.", bases.baseIrpf, config.irpfPorcentaje, calculo.irpfImporte)}
                                ${filaEmpresa("Total Seguridad Social Empresa", "", "", calculo.empresa.total)}
                            </tbody>
                        </table>
                    </div>
                </section>
            </article>
        `;
    }

    function cajaDatos(titulo, subtitulo, filas) {
        return `<div class="nominaCajaInfo"><div class="nominaTituloCaja"><span>${titulo}</span><span></span><span>${subtitulo}</span></div>${filas.map(([etiqueta, valor]) => `<div class="nominaInfoLinea"><span>${escaparHtml(etiqueta)}</span><span>${escaparHtml(valor)}</span></div>`).join("")}</div>`;
    }

    function conceptoLinea(nombre, importe) {
        return `<div class="conceptoLinea"><span>${escaparHtml(nombre)}</span><span></span><span class="importe">${importeNomina(importe)}</span></div>`;
    }

    function deduccionLinea(nombre, base, tipo, importe) {
        return `<div class="deduccionLinea"><span>${escaparHtml(nombre)}</span><span class="num">${importeNomina(base)}</span><span class="num">${importePorcentaje(tipo)}</span><span class="num">${importeNomina(importe)}</span></div>`;
    }

    function baseLinea(nombre, importe) {
        return `<div class="baseLinea"><span>${escaparHtml(nombre)}</span><span>${importeNomina(importe)}</span></div>`;
    }

    function filaEmpresa(concepto, base, tipo, aportacion) {
        return `<tr><td>${escaparHtml(concepto)}</td><td>${base === "" ? "" : importeNomina(base)}</td><td>${tipo === "" ? "" : importePorcentaje(tipo)}</td><td>${aportacion === "" ? "" : importeNomina(aportacion)}</td></tr>`;
    }

    function periodoLiquidacionNomina(calculo) {
        const mesAnterior = calculo.mes === 1 ? 12 : calculo.mes - 1;
        return { diaInicial: 26, diaFinal: 25, mesInicialNombre: nombreMesMayus(mesAnterior), mesFinalNombre: nombreMesMayus(calculo.mes), anio: calculo.anio };
    }

    function nombreMesMayus(mes) {
        return ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"][mes - 1] || "";
    }

    function importeNomina(valor) {
        if (valor === "" || valor === null || typeof valor === "undefined") return "";
        return redondear(valor).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function importePorcentaje(valor) {
        return numero(valor).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function advertencias(jornada) {
        const lista = [];
        if (!jornada.datos.length) lista.push("No hay datos de jornada guardados para este periodo.");
        if (jornada.incompletos.length) lista.push(`Hay días con horas incompletas: ${jornada.incompletos.join(", ")}.`);
        if (numero(config.salarioDiario) <= 0) lista.push("Revisa el salario diario.");
        if (numero(config.valorHoraExtra) < 0) lista.push("Revisa el valor de hora extraordinaria.");
        if (numero(config.irpfPorcentaje) < 0) lista.push("Revisa el porcentaje de IRPF.");
        return lista;
    }

    function obtenerPeriodoSeleccionado() {
        return `${periodoAnio.value}-${periodoMes.value}`;
    }

    function valorManual(valor, automatico) {
        return valor === "" || valor === null || Number.isNaN(Number(valor)) ? redondear(automatico) : redondear(numero(valor));
    }

    function numero(valor) {
        if (typeof valor === "number") return Number.isFinite(valor) ? valor : 0;
        let limpio = String(valor ?? "").trim().replace(/\s/g, "");
        const tieneComa = limpio.includes(",");
        const tienePunto = limpio.includes(".");

        if (tieneComa && tienePunto) {
            limpio = limpio.replace(/\./g, "").replace(",", ".");
        } else if (tieneComa) {
            limpio = limpio.replace(",", ".");
        }

        const n = Number(limpio);
        return Number.isFinite(n) ? n : 0;
    }

    function redondear(valor) {
        return Math.round((Number(valor) + 1e-9) * 100) / 100;
    }

    function suma(valores) {
        return valores.reduce((total, valor) => redondear(total + numero(valor)), 0);
    }

    function euros(valor) {
        return `${redondear(valor).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
    }

    function leerJson(clave, fallback) {
        try {
            return JSON.parse(localStorage.getItem(clave) || JSON.stringify(fallback));
        } catch {
            return fallback;
        }
    }

    function escaparHtml(valor) {
        return String(valor ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function avisar(mensaje) {
        avisos.textContent = mensaje || "";
    }
});

