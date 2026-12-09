document.addEventListener("DOMContentLoaded", async () => {
    const SUPABASE_URL = "https://dpdlcrechuymojbdbtoi.supabase.co";
    const SUPABASE_KEY = "sb_publishable_hVtiEaNhrljcdvlwGVevQg_Dn1jn5pd";
    const supabaseClient = window.supabase
        ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
        : null;

    const btnGuardar = document.getElementById("btnGuardar");
    const btnCargar = document.getElementById("btnCargar");
    const btnPdf = document.getElementById("btnPdf");
    const btnCsv = document.getElementById("btnCsv");
    const btnActualizarApp = document.getElementById("btnActualizarApp");
    const btnLimpiarPeriodo = document.getElementById("btnLimpiarPeriodo");
    const btnAccionesMenu = document.getElementById("btnAccionesMenu");
    const accionesMenu = document.getElementById("accionesMenu");
    const accionesPanel = document.querySelector(".accionesPanel");
    const btnLogin = document.getElementById("btnLogin");
    const btnRegistro = document.getElementById("btnRegistro");
    const btnLogout = document.getElementById("btnLogout");
    const authStatus = document.getElementById("authStatus");
    const authEmail = document.getElementById("authEmail");
    const authPassword = document.getElementById("authPassword");
    const perfilNombreInput = document.getElementById("perfilNombreInput");
    const perfilDniInput = document.getElementById("perfilDniInput");
    const perfilNombre = document.getElementById("perfilNombre");
    const perfilDni = document.getElementById("perfilDni");
    const periodoMes = document.getElementById("periodoMes");
    const periodoAnio = document.getElementById("periodoAnio");
    const periodoActual = document.getElementById("periodoActual");
    const estadoGuardado = document.getElementById("estadoGuardado");
    const appVersionVisible = document.getElementById("appVersionVisible");
    const observacionesFinales = document.getElementById("observacionesFinales");
    const firmaCanvas = document.getElementById("firmaCanvas");
    const firmaImagenInput = document.getElementById("firmaImagenInput");
    const btnLimpiarFirma = document.getElementById("btnLimpiarFirma");
    const tbody = document.getElementById("tablaBody");

    const STORAGE_JORNADAS = "jornadasPorPeriodo";
    const STORAGE_PERIODO_ACTIVO = "periodoActivo";
    const APP_VERSION = "20261209-1";
    const RETRASO_SINCRONIZACION_MS = 1500;
    let periodoEnPantalla = "";
    let temporizadorSincronizacion = null;
    let hayCambiosLocalesPendientes = false;
    let cargaAutomaticaEnCurso = false;
    let firmaDibujando = false;
    let firmaTieneContenido = false;

    // Inicializar desplegable de años dinámicamente
    inicializarSelectorAnios();
    inicializarFirma();
    mostrarVersionApp();
    comprobarActualizacionApp();

    btnAccionesMenu.addEventListener("click", () => {
        const abierto = accionesPanel.classList.toggle("abierto");
        btnAccionesMenu.setAttribute("aria-expanded", abierto ? "true" : "false");
    });

    accionesMenu.querySelectorAll("button").forEach(boton => {
        boton.addEventListener("click", () => {
            if (window.innerWidth <= 768) {
                accionesPanel.classList.remove("abierto");
                btnAccionesMenu.setAttribute("aria-expanded", "false");
            }
        });
    });

    btnGuardar.addEventListener("click", async () => {
        await guardarDatos(true);
    });

    btnCargar.addEventListener("click", async () => {
        await cargarDatosGuardados();
    });

    btnPdf.addEventListener("click", async () => {
        await guardarDatos(true);
        exportarPDF();
    });

    window.addEventListener("beforeprint", prepararImpresion);
    window.addEventListener("afterprint", limpiarImpresion);

    btnCsv.addEventListener("click", exportarCSV);
    btnActualizarApp?.addEventListener("click", forzarActualizacionApp);

    btnLimpiarPeriodo.addEventListener("click", limpiarPeriodo);
    btnLogin.addEventListener("click", iniciarSesion);
    btnRegistro.addEventListener("click", crearCuenta);
    btnLogout.addEventListener("click", cerrarSesion);

    observacionesFinales.addEventListener("input", () => {
        marcarCambioLocal();
    });

    function inicializarSelectorAnios() {
        const anioActual = new Date().getFullYear();
        const anioInicio = 2025;
        const anioFin = 2035;

        periodoAnio.innerHTML = "";
        for (let i = anioInicio; i <= anioFin; i++) {
            const option = document.createElement("option");
            option.value = String(i);
            option.textContent = String(i);
            if (i === anioActual) {
                option.selected = true;
            }
            periodoAnio.appendChild(option);
        }

        if (anioActual < anioInicio || anioActual > anioFin) {
            periodoAnio.value = String(anioInicio);
        }
    }

    function actualizarEstadoGuardado(mensaje, tipo = "neutro") {
        estadoGuardado.textContent = mensaje;
        estadoGuardado.dataset.tipo = tipo;
    }

    function inicializarFirma() {
        ajustarTamanoFirma();

        window.addEventListener("resize", () => {
            const firmaActual = obtenerFirmaDataUrl();
            ajustarTamanoFirma();
            if (firmaActual) {
                pintarFirmaDesdeImagen(firmaActual);
            }
        });

        firmaCanvas.addEventListener("pointerdown", iniciarTrazoFirma);
        firmaCanvas.addEventListener("pointermove", moverTrazoFirma);
        firmaCanvas.addEventListener("pointerup", finalizarTrazoFirma);
        firmaCanvas.addEventListener("pointercancel", finalizarTrazoFirma);
        firmaCanvas.addEventListener("pointerleave", finalizarTrazoFirma);

        firmaImagenInput.addEventListener("change", cargarImagenFirma);
        btnLimpiarFirma.addEventListener("click", () => {
            limpiarFirma();
            marcarCambioLocal();
        });
    }

    function ajustarTamanoFirma() {
        const rect = firmaCanvas.getBoundingClientRect();
        const escala = window.devicePixelRatio || 1;
        firmaCanvas.width = Math.max(1, Math.round(rect.width * escala));
        firmaCanvas.height = Math.max(1, Math.round(rect.height * escala));

        const ctx = firmaCanvas.getContext("2d");
        ctx.setTransform(escala, 0, 0, escala, 0, 0);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#111";
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, rect.width, rect.height);
        firmaTieneContenido = false;
    }

    function posicionFirma(evento) {
        const rect = firmaCanvas.getBoundingClientRect();
        return {
            x: evento.clientX - rect.left,
            y: evento.clientY - rect.top
        };
    }

    function iniciarTrazoFirma(evento) {
        evento.preventDefault();
        firmaDibujando = true;
        firmaCanvas.setPointerCapture(evento.pointerId);
        const punto = posicionFirma(evento);
        const ctx = firmaCanvas.getContext("2d");
        ctx.beginPath();
        ctx.moveTo(punto.x, punto.y);
    }

    function moverTrazoFirma(evento) {
        if (!firmaDibujando) return;

        evento.preventDefault();
        const punto = posicionFirma(evento);
        const ctx = firmaCanvas.getContext("2d");
        ctx.lineTo(punto.x, punto.y);
        ctx.stroke();
        firmaTieneContenido = true;
    }

    function finalizarTrazoFirma(evento) {
        if (!firmaDibujando) return;

        firmaDibujando = false;
        try {
            firmaCanvas.releasePointerCapture(evento.pointerId);
        } catch {
            // El navegador puede liberar el puntero automáticamente.
        }
        marcarCambioLocal();
    }

    function limpiarFirma() {
        const rect = firmaCanvas.getBoundingClientRect();
        const ctx = firmaCanvas.getContext("2d");
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, rect.width, rect.height);
        firmaTieneContenido = false;
        firmaImagenInput.value = "";
    }

    function obtenerFirmaDataUrl() {
        return firmaTieneContenido ? firmaCanvas.toDataURL("image/png") : "";
    }

    function pintarFirmaDesdeImagen(dataUrl, alCargar = null) {
        if (!dataUrl) {
            limpiarFirma();
            if (alCargar) alCargar();
            return;
        }

        const imagen = new Image();
        imagen.onload = () => {
            limpiarFirma();
            const rect = firmaCanvas.getBoundingClientRect();
            const ctx = firmaCanvas.getContext("2d");
            const escala = Math.min(rect.width / imagen.width, rect.height / imagen.height);
            const ancho = imagen.width * escala;
            const alto = imagen.height * escala;
            const x = (rect.width - ancho) / 2;
            const y = (rect.height - alto) / 2;
            ctx.drawImage(imagen, x, y, ancho, alto);
            firmaTieneContenido = true;
            if (alCargar) alCargar();
        };
        imagen.src = dataUrl;
    }

    function cargarImagenFirma() {
        const archivo = firmaImagenInput.files?.[0];
        if (!archivo) return;

        const lector = new FileReader();
        lector.onload = () => {
            pintarFirmaDesdeImagen(String(lector.result || ""), () => {
                marcarCambioLocal();
            });
        };
        lector.readAsDataURL(archivo);
    }

    function empaquetarObservacionesFirma() {
        const texto = observacionesFinales.value;
        const firma = obtenerFirmaDataUrl();

        if (!firma) {
            return texto;
        }

        return JSON.stringify({
            version: 1,
            texto,
            firma
        });
    }

    function desempaquetarObservacionesFirma(valor) {
        if (!valor) {
            return { texto: "", firma: "" };
        }

        try {
            const parsed = JSON.parse(valor);
            if (parsed && typeof parsed === "object" && "firma" in parsed) {
                return {
                    texto: parsed.texto || "",
                    firma: parsed.firma || ""
                };
            }
        } catch {
            // Valor antiguo: texto plano.
        }

        return { texto: valor, firma: "" };
    }

    async function comprobarActualizacionApp() {
        try {
            const respuesta = await fetch(`app-version.json?v=${Date.now()}`, { cache: "no-store" });
            if (!respuesta.ok) return;

            const info = await respuesta.json();
            const versionPublicada = String(info.version || "");

            if (versionPublicada && versionPublicada !== APP_VERSION) {
                const recargar = confirm("Hay una nueva versión de la app. ¿Quieres actualizar ahora?");

                if (recargar) {
                    window.location.reload();
                } else {
                    actualizarEstadoGuardado("Hay una actualización pendiente", "local");
                }
            }
        } catch (error) {
            console.warn("No se pudo comprobar la versión de la app", error);
        }
    }

    function mostrarVersionApp() {
        if (appVersionVisible) {
            appVersionVisible.textContent = APP_VERSION;
        }
    }

    async function forzarActualizacionApp() {
        actualizarEstadoGuardado("Actualizando app...", "local");

        try {
            if ("serviceWorker" in navigator) {
                const registros = await navigator.serviceWorker.getRegistrations();
                await Promise.all(registros.map(registro => registro.unregister()));
            }

            if ("caches" in window) {
                const claves = await caches.keys();
                await Promise.all(claves.map(clave => caches.delete(clave)));
            }
        } catch (error) {
            console.warn("No se pudo limpiar toda la caché de la app", error);
        }

        const url = new URL(window.location.href);
        url.searchParams.set("v", Date.now().toString());
        window.location.replace(url.toString());
    }

    function marcarCambioLocal(fila = null) {
        if (fila) {
            calcularHorasFila(fila);
        } else {
            actualizarTotales();
        }

        hayCambiosLocalesPendientes = true;
        guardarDatos();
        actualizarEstadoGuardado("Cambios pendientes de sincronizar", "local");
        programarSincronizacionNube();
    }

    function programarSincronizacionNube() {
        window.clearTimeout(temporizadorSincronizacion);
        temporizadorSincronizacion = window.setTimeout(sincronizarNubeSilenciosamente, RETRASO_SINCRONIZACION_MS);
    }

    async function sincronizarNubeSilenciosamente() {
        const user = await actualizarEstadoSesion();

        if (!user) {
            actualizarEstadoGuardado("Cambios guardados en este dispositivo", "local");
            return;
        }

        actualizarEstadoGuardado("Sincronizando con la nube...", "local");

        const periodo = obtenerPeriodo();
        const datos = recogerDatos();
        const guardadoEnNube = await guardarDatosEnNube(periodo, datos, false);

        actualizarEstadoGuardado(
            guardadoEnNube ? "Sincronizado con la nube" : "Pendiente de sincronizar",
            guardadoEnNube ? "nube" : "local"
        );

        if (guardadoEnNube) {
            hayCambiosLocalesPendientes = false;
        }
    }

    async function actualizarEstadoSesion() {
        if (!supabaseClient) {
            authStatus.textContent = "Supabase no está disponible";
            return null;
        }

        const { data } = await supabaseClient.auth.getSession();
        const user = data.session?.user || null;

        authStatus.textContent = user
            ? `Sesión iniciada: ${user.email}`
            : "Sin iniciar sesión";

        document.querySelector(".authPanel").classList.toggle("sesionActiva", Boolean(user));
        btnLogout.disabled = !user;
        return user;
    }

    function pintarPerfil(perfil = null) {
        perfilNombre.textContent = perfil?.nombre_completo || "Sin perfil cargado";
        perfilDni.textContent = perfil?.dni_nie || "Sin datos";
        perfilNombreInput.value = perfil?.nombre_completo || "";
        perfilDniInput.value = perfil?.dni_nie || "";
    }

    function obtenerPerfilFormulario() {
        return {
            nombre_completo: perfilNombreInput.value.trim(),
            dni_nie: perfilDniInput.value.trim().toUpperCase()
        };
    }

    async function cargarPerfilUsuario(user) {
        if (!supabaseClient || !user) {
            pintarPerfil();
            return null;
        }

        const { data, error } = await supabaseClient
            .from("perfiles")
            .select("nombre_completo, dni_nie")
            .eq("user_id", user.id)
            .maybeSingle();

        if (error) {
            console.error("No se pudo cargar el perfil", error);
            pintarPerfil();
            return null;
        }

        if (data) {
            pintarPerfil(data);
            return data;
        }

        pintarPerfil();
        return null;
    }

    async function guardarPerfilUsuario(user, perfil, mostrarError = true) {
        if (!supabaseClient || !user) return false;

        const { error } = await supabaseClient
            .from("perfiles")
            .upsert({
                user_id: user.id,
                email: user.email,
                nombre_completo: perfil.nombre_completo,
                dni_nie: perfil.dni_nie,
                updated_at: new Date().toISOString()
            }, {
                onConflict: "user_id"
            });

        if (error) {
            if (mostrarError) {
                alert(`No se pudo guardar el perfil: ${error.message}`);
            }
            return false;
        }

        pintarPerfil(perfil);
        return true;
    }

    async function iniciarSesion() {
        if (!supabaseClient) return;

        const email = authEmail.value.trim();
        const password = authPassword.value;

        if (!email || !password) {
            alert("Introduce email y contraseña");
            return;
        }

        const { error } = await supabaseClient.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            alert(`No se pudo iniciar sesión: ${error.message}`);
            return;
        }

        authPassword.value = "";
        const user = await actualizarEstadoSesion();
        await cargarPerfilUsuario(user);
        await cargarDatosGuardados(false);
    }

    async function crearCuenta() {
        if (!supabaseClient) return;

        const email = authEmail.value.trim();
        const password = authPassword.value;
        const perfil = obtenerPerfilFormulario();

        if (!email || !password || !perfil.nombre_completo || !perfil.dni_nie) {
            alert("Introduce email, contraseña, nombre completo y DNI/NIE");
            return;
        }

        const { error } = await supabaseClient.auth.signUp({
            email,
            password,
            options: {
                data: {
                    nombre_completo: perfil.nombre_completo,
                    dni_nie: perfil.dni_nie
                }
            }
        });

        if (error) {
            alert(`No se pudo crear la cuenta: ${error.message}`);
            return;
        }

        authPassword.value = "";
        const user = await actualizarEstadoSesion();
        if (user) {
            await guardarPerfilUsuario(user, perfil);
        }
        actualizarEstadoGuardado("Cuenta creada", "nube");
        alert("Cuenta creada. Si Supabase te envía un email de confirmación, confírmalo antes de entrar.");
    }

    async function cerrarSesion() {
        if (!supabaseClient) return;

        const datos = recogerDatos();
        const periodo = obtenerPeriodo();
        const guardadoEnNube = await guardarDatosEnNube(periodo, datos, false);

        await supabaseClient.auth.signOut();
        await actualizarEstadoSesion();
        pintarPerfil();
        limpiarPantalla();

        alert(guardadoEnNube
            ? "Datos guardados en la nube. Sesión cerrada."
            : "Sesión cerrada.");
    }

    async function limpiarPeriodo() {
        const periodo = obtenerPeriodo();

        if (!periodo) {
            alert("Selecciona un periodo antes de limpiarlo.");
            return;
        }

        const confirmado = confirm(`Vas a borrar los datos del periodo ${periodo}. Esta acción no se puede deshacer. ¿Continuar?`);

        if (!confirmado) return;

        const borradoEnNube = await borrarPeriodoEnNube(periodo);

        const mapa = leerJornadasPorPeriodo();
        delete mapa[periodo];
        localStorage.setItem(STORAGE_JORNADAS, JSON.stringify(mapa));
        observacionesFinales.value = "";
        limpiarFirma();
        generarPeriodo();
        guardarDatosLocales(periodo, recogerDatos(), "");

        alert(borradoEnNube
            ? "Periodo limpiado en este dispositivo y en la nube."
            : "Periodo limpiado en este dispositivo.");
        actualizarEstadoGuardado("Periodo limpiado", "local");
    }

    function migrarStorageAntiguo() {
        if (localStorage.getItem(STORAGE_JORNADAS)) return;

        const periodoViejo = localStorage.getItem("periodoRicardo");
        const datosViejos = localStorage.getItem("jornadaRicardo");

        if (!periodoViejo || !datosViejos) return;

        try {
            const mapa = {
                [periodoViejo]: {
                    datos: JSON.parse(datosViejos),
                    observaciones: localStorage.getItem("observacionesFinalesRicardo") || ""
                }
            };
            localStorage.setItem(STORAGE_JORNADAS, JSON.stringify(mapa));
            localStorage.setItem(STORAGE_PERIODO_ACTIVO, periodoViejo);
        } catch (error) {
            console.error("No se pudieron migrar los datos guardados", error);
        }
    }

    function leerJornadasPorPeriodo() {
        const raw = localStorage.getItem(STORAGE_JORNADAS);
        if (!raw) return {};
        try { return JSON.parse(raw); } catch (error) { return {}; }
    }

    function obtenerDatosPeriodo(periodo) {
        if (!periodo) return null;
        return leerJornadasPorPeriodo()[periodo] || null;
    }

    function iniciarPeriodo() {
        const periodoGuardado = localStorage.getItem(STORAGE_PERIODO_ACTIVO)
            || localStorage.getItem("periodoRicardo");

        if (periodoGuardado) {
            const [anio, mes] = periodoGuardado.split("-");
            if (periodoAnio.querySelector(`option[value="${anio}"]`)) {
                periodoAnio.value = anio;
            }
            periodoMes.value = mes;
        } else {
            const hoy = new Date();
            periodoMes.value = String(hoy.getMonth() + 1).padStart(2, "0");
            periodoAnio.value = String(hoy.getFullYear());
        }

        periodoEnPantalla = obtenerPeriodo();
        localStorage.setItem(STORAGE_PERIODO_ACTIVO, periodoEnPantalla);
        generarPeriodo();
        cargarDatos();
    }

    async function cambiarMesActivo() {
        const periodoActualGuardar = periodoEnPantalla || obtenerPeriodo();

        if (periodoActualGuardar && tbody.querySelectorAll("tr").length > 0) {
            guardarDatosLocales(
                periodoActualGuardar,
                recogerDatos(),
                empaquetarObservacionesFirma()
            );
        }

        const nuevoPeriodo = obtenerPeriodo();
        if (!nuevoPeriodo) return;

        periodoEnPantalla = nuevoPeriodo;
        localStorage.setItem(STORAGE_PERIODO_ACTIVO, nuevoPeriodo);
        generarPeriodo();

        const user = await actualizarEstadoSesion();
        if (user) {
            await cargarDatosGuardados(false);
        } else {
            cargarDatos();
        }
    }

    periodoMes.addEventListener("change", cambiarMesActivo);
    periodoAnio.addEventListener("change", cambiarMesActivo);
    window.addEventListener("focus", cargarNubeAutomaticamente);
    window.addEventListener("online", cargarNubeAutomaticamente);
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
            cargarNubeAutomaticamente();
        }
    });
    window.setInterval(() => {
        if (document.visibilityState === "visible") {
            cargarNubeAutomaticamente();
        }
    }, 60000);

    migrarStorageAntiguo();
    iniciarPeriodo();
    const userInicial = await actualizarEstadoSesion();
    await cargarPerfilUsuario(userInicial);
    if (userInicial) {
        await cargarDatosGuardados(false);
    }

    function obtenerPeriodo() {
        const mes = periodoMes.value;
        const anio = Number(periodoAnio.value);
        if (!mes || !anio) return "";
        return `${anio}-${mes}`;
    }

    function generarPeriodo() {
        const periodo = obtenerPeriodo();
        if (!periodo) return;

        tbody.innerHTML = "";

        const [anio, mes] = periodo.split("-").map(Number);
        const fechaInicio = new Date(anio, mes - 2, 26, 0, 0, 0);
        const fechaFin = new Date(anio, mes - 1, 25, 0, 0, 0);
        const fecha = new Date(fechaInicio);

        periodoActual.textContent = `${formatearFecha(fechaInicio)} - ${formatearFecha(fechaFin)}`;

        while (fecha <= fechaFin) {
            tbody.appendChild(crearFilaDia(new Date(fecha)));
            fecha.setDate(fecha.getDate() + 1);
        }
        actualizarTotales();
        irAlDiaActual();
    }

    function crearFilaDia(fecha) {
        const fila = document.createElement("tr");
        const fechaFormateada = formatearFecha(fecha);

        fila.dataset.fecha = fechaFormateada;
        if (esFinSemana(fecha)) {
            fila.classList.add("fila-fin-semana");
        }
        if (fechaFormateada === formatearFecha(new Date())) {
            fila.classList.add("fila-hoy");
        }

        fila.innerHTML = `
                <td class="fecha" data-label="Fecha">
                    ${fechaFormateada}
                    <br>
                    <small class="${esFinSemana(fecha) ? "fecha-fin-semana" : ""}">
                        ${nombreDia(fecha)}
                    </small>
                </td>
                <td data-label="Entrada mañana">
                    <input type="time" data-gps-campo="entradaM" aria-label="Entrada mañana ${fechaFormateada}">
                    <span class="gpsEstado" data-gps-campo="entradaM" aria-label="GPS no comprobado"></span>
                    <button class="ahora" type="button">Ahora</button>
                </td>
                <td data-label="Salida mañana">
                    <input type="time" data-gps-campo="salidaM" aria-label="Salida mañana ${fechaFormateada}">
                    <span class="gpsEstado" data-gps-campo="salidaM" aria-label="GPS no comprobado"></span>
                    <button class="ahora" type="button">Ahora</button>
                </td>
                <td data-label="Entrada tarde">
                    <input type="time" data-gps-campo="entradaT" aria-label="Entrada tarde ${fechaFormateada}">
                    <span class="gpsEstado" data-gps-campo="entradaT" aria-label="GPS no comprobado"></span>
                    <button class="ahora" type="button">Ahora</button>
                </td>
                <td data-label="Salida tarde">
                    <input type="time" data-gps-campo="salidaT" aria-label="Salida tarde ${fechaFormateada}">
                    <span class="gpsEstado" data-gps-campo="salidaT" aria-label="GPS no comprobado"></span>
                    <button class="ahora" type="button">Ahora</button>
                </td>
                <td class="totalHoras" data-label="Total horas">0:00</td>
                <td class="horasExtras" data-label="Horas extras">0:00</td>
                <td data-label="Dieta EUR">
                    <input type="number" min="0" max="99.99" step="0.01" value="0.00" aria-label="Dieta ${fechaFormateada}">
                </td>
                <td data-label="Pernocta EUR">
                    <input type="number" min="0" max="999" step="1" value="0" aria-label="Pernocta ${fechaFormateada}">
                </td>
                <td data-label="Observaciones">
                    <textarea aria-label="Observaciones ${fechaFormateada}"></textarea>
                </td>
            `;

        configurarFila(fila);
        return fila;
    }

    function prepararImpresion() {
        document.querySelectorAll("#tablaJornada tbody td").forEach(celda => {
            const campo = celda.querySelector("input, textarea, select");

            if (!campo) {
                return;
            }

            const valor = campo.value.trim();
            celda.dataset.printValue = valor || "--";
            celda.classList.add("celdaImpresion");
        });
    }

    function limpiarImpresion() {
        document.querySelectorAll(".celdaImpresion").forEach(celda => {
            delete celda.dataset.printValue;
            celda.classList.remove("celdaImpresion");
        });
    }

    function configurarFila(fila) {
        fila.querySelectorAll('input[type="time"]').forEach(input => {
            input.addEventListener("change", async () => {
                marcarCambioLocal(fila);

                if (!input.value) {
                    borrarGPSCampo(fila, input.dataset.gpsCampo);
                    actualizarIconoGPS(fila, input.dataset.gpsCampo);
                    marcarCambioLocal(fila);
                    return;
                }

                const resultadoGPS = await guardarGPS(fila, input.dataset.gpsCampo);
                if (!resultadoGPS.ok) {
                    alert(resultadoGPS.mensaje);
                } else {
                    marcarCambioLocal(fila);
                    actualizarEstadoGuardado("Hora y ubicación actualizadas", "local");
                    return;
                }
                marcarCambioLocal(fila);
            });
            input.addEventListener("input", () => {
                marcarCambioLocal(fila);
            });
        });

        fila.querySelectorAll('input[type="number"]').forEach(input => {
            input.addEventListener("change", () => {
                marcarCambioLocal();
            });
            input.addEventListener("input", () => {
                marcarCambioLocal();
            });
        });

        fila.querySelector("textarea").addEventListener("input", () => {
            marcarCambioLocal();
        });

        fila.querySelectorAll(".ahora").forEach(btn => {
            btn.addEventListener("click", async () => {
                const input = btn.parentElement.querySelector("input[type='time']");
                const ahora = new Date();
                const h = String(ahora.getHours()).padStart(2, "0");
                const m = String(ahora.getMinutes()).padStart(2, "0");
                const horaFichaje = `${h}:${m}`;

                input.value = horaFichaje;
                marcarCambioLocal(fila);

                btn.disabled = true;
                const resultadoGPS = await guardarGPS(fila, input.dataset.gpsCampo);
                btn.disabled = false;

                if (input.value !== horaFichaje) {
                    input.value = horaFichaje;
                }

                if (!resultadoGPS.ok) {
                    alert(resultadoGPS.mensaje);
                } else {
                    marcarCambioLocal(fila);
                    actualizarEstadoGuardado("Hora y ubicación guardadas", "local");
                    return;
                }

                marcarCambioLocal(fila);
            });
        });

        actualizarIconosGPSFila(fila);
    }

    function calcularHorasFila(fila) {
        const tiempos = fila.querySelectorAll("input[type='time']");
        const entradaM = tiempos[0].value;
        const salidaM = tiempos[1].value;
        const entradaT = tiempos[2].value;
        const salidaT = tiempos[3].value;

        let minutos = 0;

        if (entradaM && salidaT && !salidaM && !entradaT) {
            minutos = diferenciaMinutos(entradaM, salidaT);
        } else {
            minutos += diferenciaMinutos(entradaM, salidaM);
            minutos += diferenciaMinutos(entradaT, salidaT);
        }

        fila.querySelector(".totalHoras").textContent = convertirMinutos(minutos);
        calcularExtras(fila, minutos);
        actualizarTotales();
    }

    function irAlDiaActual() {
        const filaHoy = document.querySelector("#tablaBody .fila-hoy");

        if (!filaHoy) return;

        window.setTimeout(() => {
            filaHoy.scrollIntoView({
                behavior: "smooth",
                block: "center",
                inline: "nearest"
            });
        }, 100);
    }

    function calcularExtras(fila, minutos) {
        const exceso = minutos - 480;
        if (exceso <= 0) {
            fila.querySelector(".horasExtras").textContent = "0:00";
            return;
        }
        const minutosExtras = Math.floor((exceso + 20) / 30) * 30;
        fila.querySelector(".horasExtras").textContent = convertirMinutos(minutosExtras);
    }

    function actualizarTotales() {
        let minutosTrabajados = 0;
        let minutosExtras = 0;
        let totalDietas = 0;
        let totalPernoctas = 0;
        let totalDias = 0;

        document.querySelectorAll("#tablaBody tr").forEach(fila => {
            const horas = fila.querySelector(".totalHoras").textContent;
            const extras = fila.querySelector(".horasExtras").textContent;
            const numeros = fila.querySelectorAll("input[type='number']");

            if (horas !== "0:00") {
                totalDias++;
            }

            minutosTrabajados += convertirHorasAMinutos(horas);
            minutosExtras += convertirHorasAMinutos(extras);
            totalDietas += parseFloat(numeros[0].value) || 0;
            totalPernoctas += parseFloat(numeros[1].value) || 0;
        });

        document.getElementById("totalDias").textContent = totalDias;
        document.getElementById("totalHoras").textContent = convertirMinutos(minutosTrabajados);
        document.getElementById("totalExtras").textContent = convertirMinutos(minutosExtras);
        document.getElementById("totalDietas").textContent = totalDietas.toFixed(2).replace(".", ",");
        document.getElementById("totalPernoctas").textContent = totalPernoctas.toFixed(0);
    }

    function convertirMinutos(minutos) {
        const horas = Math.floor(minutos / 60);
        const mins = minutos % 60;
        return `${horas}:${String(mins).padStart(2, "0")}`;
    }

    function convertirHorasAMinutos(valor) {
        const [horas, minutos] = valor.split(":").map(Number);
        return (horas * 60) + minutos;
    }

    function diferenciaMinutos(inicio, fin) {
        if (!inicio || !fin) return 0;
        const [h1, m1] = inicio.split(":").map(Number);
        const [h2, m2] = fin.split(":").map(Number);
        const diferencia = (h2 * 60 + m2) - (h1 * 60 + m1);
        return Math.max(0, diferencia);
    }

    function guardarGPS(fila, campo) {
        if (!navigator.geolocation) {
            guardarErrorGPS(fila, campo, "Geolocalización no disponible");
            return Promise.resolve({
                ok: false,
                mensaje: "No se pudo obtener la ubicación: este dispositivo o navegador no permite geolocalización."
            });
        }

        return new Promise(resolve => {
            navigator.geolocation.getCurrentPosition(
                pos => {
                    const gps = leerGPSFila(fila);
                    gps[campo || "general"] = {
                        estado: "ok",
                        lat: pos.coords.latitude,
                        lon: pos.coords.longitude,
                        precision: pos.coords.accuracy,
                        fecha: new Date().toISOString()
                    };
                    fila.dataset.gps = JSON.stringify(gps);
                    actualizarIconoGPS(fila, campo);
                    resolve({ ok: true });
                },
                error => {
                    const mensaje = mensajeErrorGPS(error);
                    guardarErrorGPS(fila, campo, mensaje);
                    resolve({
                        ok: false,
                        mensaje
                    });
                },
                {
                    enableHighAccuracy: true,
                    timeout: 10000,
                    maximumAge: 0
                }
            );
        });
    }

    function guardarErrorGPS(fila, campo, motivo) {
        const gps = leerGPSFila(fila);
        gps[campo || "general"] = {
            estado: "error",
            motivo,
            fecha: new Date().toISOString()
        };
        fila.dataset.gps = JSON.stringify(gps);
        actualizarIconoGPS(fila, campo);
    }

    function leerGPSFila(fila) {
        if (!fila.dataset.gps) return {};

        try {
            const gps = JSON.parse(fila.dataset.gps);
            return gps && typeof gps === "object" ? gps : {};
        } catch {
            return {};
        }
    }

    function borrarGPSCampo(fila, campo) {
        if (!campo) return;

        const gps = leerGPSFila(fila);
        delete gps[campo];

        if (Object.keys(gps).length) {
            fila.dataset.gps = JSON.stringify(gps);
        } else {
            delete fila.dataset.gps;
        }
    }

    function actualizarIconoGPS(fila, campo) {
        if (!campo) return;

        const icono = fila.querySelector(`.gpsEstado[data-gps-campo="${campo}"]`);
        if (!icono) return;

        const gps = leerGPSFila(fila);
        const estado = gps[campo];

        icono.classList.remove("gpsOk", "gpsError");
        icono.textContent = "";
        icono.title = "";
        icono.setAttribute("aria-label", "GPS no comprobado");

        if (!estado) return;

        const esOk = estado.estado === "ok" || (estado.lat && estado.lon);

        if (esOk) {
            icono.textContent = "📍";
            icono.classList.add("gpsOk");
            icono.title = estado.precision
                ? `Ubicación guardada. Precisión aproximada: ${Math.round(estado.precision)} m`
                : "Ubicación guardada";
            icono.setAttribute("aria-label", "GPS guardado");
            return;
        }

        icono.textContent = "📍✕";
        icono.classList.add("gpsError");
        icono.title = estado.motivo || "No se pudo guardar la ubicación";
        icono.setAttribute("aria-label", "GPS no guardado");
    }

    function actualizarIconosGPSFila(fila) {
        fila.querySelectorAll('input[type="time"][data-gps-campo]').forEach(input => {
            actualizarIconoGPS(fila, input.dataset.gpsCampo);
        });
    }

    function mensajeErrorGPS(error) {
        if (error?.code === 1) {
            return "Hora guardada, pero no se pudo guardar la ubicación porque el permiso de GPS fue denegado.";
        }

        if (error?.code === 2) {
            return "Hora guardada, pero no se pudo obtener la ubicación en este momento.";
        }

        if (error?.code === 3) {
            return "Hora guardada, pero el GPS tardó demasiado en responder.";
        }

        return "Hora guardada, pero no se pudo guardar la ubicación.";
    }

    function recogerDatos() {
        const filas = document.querySelectorAll("#tablaBody tr");
        const datos = [];

        filas.forEach(fila => {
            const tiempos = fila.querySelectorAll("input[type='time']");
            const numeros = fila.querySelectorAll("input[type='number']");

            datos.push({
                fecha: fila.dataset.fecha,
                entradaM: tiempos[0].value,
                salidaM: tiempos[1].value,
                entradaT: tiempos[2].value,
                salidaT: tiempos[3].value,
                dieta: numeros[0].value,
                pernocta: numeros[1].value,
                observacion: fila.querySelector("textarea").value,
                gps: fila.dataset.gps || ""
            });
        });

        return datos;
    }

    function obtenerDatosExportacion() {
        const filas = Array.from(document.querySelectorAll("#tablaBody tr"));

        return filas.map(fila => {
            const tiempos = fila.querySelectorAll("input[type='time']");
            const numeros = fila.querySelectorAll("input[type='number']");
            const fecha = fila.dataset.fecha || "";
            const dia = fila.querySelector(".fecha small")?.textContent.trim() || "";

            return {
                fecha,
                dia,
                entradaM: tiempos[0]?.value || "--",
                salidaM: tiempos[1]?.value || "--",
                entradaT: tiempos[2]?.value || "--",
                salidaT: tiempos[3]?.value || "--",
                totalHoras: fila.querySelector(".totalHoras")?.textContent || "0:00",
                horasExtras: fila.querySelector(".horasExtras")?.textContent || "0:00",
                dieta: numeros[0]?.value || "0.00",
                pernocta: numeros[1]?.value || "0",
                observacion: fila.querySelector("textarea")?.value.trim() || "--",
                finSemana: fila.classList.contains("fila-fin-semana"),
                hoy: fila.classList.contains("fila-hoy")
            };
        });
    }

    function exportarPDF() {
        const jspdf = window.jspdf;

        if (!jspdf?.jsPDF) {
            prepararImpresion();
            window.print();
            return;
        }

        const periodo = obtenerPeriodo() || "periodo";
        const doc = new jspdf.jsPDF({
            orientation: "portrait",
            unit: "pt",
            format: "letter"
        });
        const filasExportacion = obtenerDatosExportacion();
        const azul = [31, 78, 121];
        const azulClaro = [232, 238, 246];
        const amarillo = [255, 242, 184];
        const naranja = [209, 154, 0];

        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);
        doc.text("CONTROL DE JORNADA LABORAL", 306, 24, { align: "center" });
        doc.setFontSize(8);
        doc.text(perfilNombre.textContent || "", 306, 39, { align: "center" });
        doc.setFont("helvetica", "normal");
        doc.text(`DNI/NIE: ${perfilDni.textContent || ""}`, 306, 52, { align: "center" });
        doc.setFont("helvetica", "bold");
        doc.text(`Periodo: ${periodoActual.textContent || ""}`, 306, 65, { align: "center" });

        doc.autoTable({
            startY: 80,
            margin: { left: 36, right: 36 },
            tableWidth: 540,
            theme: "grid",
            head: [[
                "Fecha",
                "Ent. M",
                "Sal. M",
                "Ent. T",
                "Sal. T",
                "Total Horas",
                "Horas Extras",
                "Dieta EUR",
                "Pernocta EUR",
                "Observaciones"
            ]],
            body: filasExportacion.map(fila => [
                `${fila.fecha}\n${fila.dia}`,
                fila.entradaM,
                fila.salidaM,
                fila.entradaT,
                fila.salidaT,
                fila.totalHoras,
                fila.horasExtras,
                fila.dieta,
                fila.pernocta,
                fila.observacion
            ]),
            styles: {
                font: "helvetica",
                fontSize: 5.2,
                cellPadding: 1.1,
                lineColor: [190, 190, 190],
                lineWidth: 0.35,
                halign: "center",
                valign: "middle",
                overflow: "linebreak"
            },
            headStyles: {
                fillColor: azul,
                textColor: [255, 255, 255],
                fontStyle: "bold",
                fontSize: 4.8,
                halign: "center"
            },
            columnStyles: {
                0: { cellWidth: 50 },
                1: { cellWidth: 48 },
                2: { cellWidth: 48 },
                3: { cellWidth: 48 },
                4: { cellWidth: 48 },
                5: { cellWidth: 36 },
                6: { cellWidth: 38 },
                7: { cellWidth: 35 },
                8: { cellWidth: 40 },
                9: { cellWidth: 149, halign: "left" }
            },
            didParseCell: data => {
                if (data.section !== "body") return;

                const fila = filasExportacion[data.row.index];

                if (fila?.finSemana) {
                    data.cell.styles.fillColor = azulClaro;
                }

                if (fila?.hoy) {
                    data.cell.styles.fillColor = amarillo;
                    data.cell.styles.lineColor = naranja;
                    data.cell.styles.lineWidth = 0.8;
                }

                if (data.column.index === 0 && fila?.finSemana) {
                    data.cell.styles.textColor = [204, 0, 0];
                    data.cell.styles.fontStyle = "bold";
                }
            }
        });

        const yFinal = doc.lastAutoTable.finalY + 12;
        doc.setDrawColor(120);
        doc.setLineWidth(0.4);
        doc.line(36, yFinal - 5, 576, yFinal - 5);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);

        [
            `Total Dias Trabajados: ${document.getElementById("totalDias").textContent}`,
            `Total Horas Trabajadas: ${document.getElementById("totalHoras").textContent}`,
            `Total Horas Extras: ${document.getElementById("totalExtras").textContent}`,
            `Total Dietas: ${document.getElementById("totalDietas").textContent} EUR`,
            `Total Pernoctas: ${document.getElementById("totalPernoctas").textContent} EUR`
        ].forEach((linea, index) => {
            doc.text(linea, 36, yFinal + (index * 12));
        });

        doc.setDrawColor(120);
        doc.setLineWidth(0.5);
        doc.rect(420, yFinal, 120, 48);
        doc.text("Firma", 480, yFinal + 42, { align: "center" });

        const firma = obtenerFirmaDataUrl();
        if (firma) {
            doc.addImage(firma, "PNG", 426, yFinal + 4, 108, 32);
        }

        doc.text("Observaciones Finales", 36, yFinal + 68);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6);

        if (observacionesFinales.value.trim()) {
            doc.text(doc.splitTextToSize(observacionesFinales.value.trim(), 540), 36, yFinal + 80);
        }

        doc.save(`jornada-${periodo}.pdf`);
        actualizarEstadoGuardado("PDF exportado", "nube");
    }

    function exportarCSV() {
        guardarDatos();

        const periodo = obtenerPeriodo() || "periodo";
        const filasExportacion = obtenerDatosExportacion();
        const filas = [
            [
                "Fecha",
                "Dia",
                "Entrada mañana",
                "Salida mañana",
                "Entrada tarde",
                "Salida tarde",
                "Total horas",
                "Horas extras",
                "Dieta EUR",
                "Pernocta EUR",
                "Observaciones"
            ]
        ];

        filasExportacion.forEach(fila => {
            filas.push([
                fila.fecha || "",
                fila.dia || "",
                fila.entradaM === "--" ? "" : fila.entradaM,
                fila.salidaM === "--" ? "" : fila.salidaM,
                fila.entradaT === "--" ? "" : fila.entradaT,
                fila.salidaT === "--" ? "" : fila.salidaT,
                fila.totalHoras || "0:00",
                fila.horasExtras || "0:00",
                fila.dieta || "0.00",
                fila.pernocta || "0",
                fila.observacion === "--" ? "" : fila.observacion
            ]);
        });

        filas.push([]);
        filas.push(["Total días trabajados", document.getElementById("totalDias").textContent]);
        filas.push(["Total horas trabajadas", document.getElementById("totalHoras").textContent]);
        filas.push(["Total horas extras", document.getElementById("totalExtras").textContent]);
        filas.push(["Total dietas EUR", document.getElementById("totalDietas").textContent]);
        filas.push(["Total pernoctas EUR", document.getElementById("totalPernoctas").textContent]);
        filas.push(["Observaciones finales", observacionesFinales.value]);

        const contenido = filas
            .map(fila => fila.map(escaparCSV).join(";"))
            .join("\r\n");

        descargarArchivo(
            `jornada-${periodo}.csv`,
            "\uFEFF" + contenido,
            "text/csv;charset=utf-8"
        );

        actualizarEstadoGuardado("CSV exportado", "nube");
    }

    function escaparCSV(valor) {
        const texto = String(valor ?? "");
        return `"${texto.replace(/"/g, '""')}"`;
    }

    function descargarArchivo(nombre, contenido, tipo) {
        const blob = new Blob([contenido], { type: tipo });
        const url = URL.createObjectURL(blob);
        const enlace = document.createElement("a");

        enlace.href = url;
        enlace.download = nombre;
        document.body.appendChild(enlace);
        enlace.click();
        enlace.remove();
        URL.revokeObjectURL(url);
    }

    async function guardarDatos(sincronizarNube = false) {
        const datos = recogerDatos();
        const periodo = obtenerPeriodo();

        guardarDatosLocales(periodo, datos, empaquetarObservacionesFirma());

        if (!sincronizarNube) return;

        const guardadoEnNube = await guardarDatosEnNube(periodo, datos);

        alert(guardadoEnNube
            ? "Datos guardados en la nube correctamente"
            : "Datos guardados solo en este dispositivo.");
        actualizarEstadoGuardado(
            guardadoEnNube ? "Sincronizado con la nube" : "Guardado en este dispositivo",
            guardadoEnNube ? "nube" : "local"
        );

        if (guardadoEnNube) {
            hayCambiosLocalesPendientes = false;
        }
    }

    function guardarDatosLocales(periodo, datos, observaciones) {
        if (!periodo) return;
        const mapa = leerJornadasPorPeriodo();
        mapa[periodo] = { datos, observaciones };
        localStorage.setItem(STORAGE_JORNADAS, JSON.stringify(mapa));
        localStorage.setItem(STORAGE_PERIODO_ACTIVO, periodo);
    }

    async function guardarDatosEnNube(periodo, datos, mostrarError = true) {
        if (!supabaseClient || !periodo) return false;

        const user = await actualizarEstadoSesion();
        if (!user) return false;

        const { error } = await supabaseClient
            .from("jornadas")
            .upsert({
                user_id: user.id,
                periodo,
                datos,
                observaciones_finales: empaquetarObservacionesFirma(),
                updated_at: new Date().toISOString()
            }, {
                onConflict: "user_id,periodo"
            });

        if (error && mostrarError) {
            alert(`No se pudo guardar en Supabase: ${error.message}`);
        }

        return !error;
    }

    async function borrarPeriodoEnNube(periodo) {
        if (!supabaseClient || !periodo) return false;

        const user = await actualizarEstadoSesion();
        if (!user) return false;

        const { error } = await supabaseClient
            .from("jornadas")
            .delete()
            .eq("user_id", user.id)
            .eq("periodo", periodo);

        return !error;
    }

    function limpiarPantalla() {
        localStorage.removeItem(STORAGE_JORNADAS);
        localStorage.removeItem(STORAGE_PERIODO_ACTIVO);
        authPassword.value = "";
        observacionesFinales.value = "";
        limpiarFirma();

        const hoy = new Date();
        periodoMes.value = String(hoy.getMonth() + 1).padStart(2, "0");
        periodoAnio.value = String(hoy.getFullYear());
        periodoEnPantalla = obtenerPeriodo();
        localStorage.setItem(STORAGE_PERIODO_ACTIVO, periodoEnPantalla);
        generarPeriodo();
        actualizarTotales();
    }

    function aplicarDatoAFila(fila, dato) {
        const tiempos = fila.querySelectorAll("input[type='time']");
        const numeros = fila.querySelectorAll("input[type='number']");

        tiempos[0].value = dato.entradaM || "";
        tiempos[1].value = dato.salidaM || "";
        tiempos[2].value = dato.entradaT || "";
        tiempos[3].value = dato.salidaT || "";
        numeros[0].value = dato.dieta || "0.00";
        numeros[1].value = dato.pernocta || "0";
        fila.querySelector("textarea").value = dato.observacion || "";

        if (dato.gps) {
            fila.dataset.gps = typeof dato.gps === "string"
                ? dato.gps
                : JSON.stringify(dato.gps);
        } else {
            delete fila.dataset.gps;
        }

        actualizarIconosGPSFila(fila);
        calcularHorasFila(fila);
    }

    function cargarDatos() {
        const periodo = obtenerPeriodo();
        const entrada = obtenerDatosPeriodo(periodo);
        const observacionesFirma = desempaquetarObservacionesFirma(entrada?.observaciones || "");

        observacionesFinales.value = observacionesFirma.texto;
        pintarFirmaDesdeImagen(observacionesFirma.firma);

        if (!entrada?.datos?.length) {
            actualizarTotales();
            irAlDiaActual();
            return;
        }

        const datosPorFecha = Object.fromEntries(
            entrada.datos.map(dato => [dato.fecha, dato])
        );

        document.querySelectorAll("#tablaBody tr").forEach(fila => {
            const dato = datosPorFecha[fila.dataset.fecha];
            if (!dato) return;

            aplicarDatoAFila(fila, dato);
        });

        actualizarTotales();
        irAlDiaActual();
    }

    async function cargarDatosGuardados(mostrarAviso = true) {
        const cargadoDeNube = await cargarDatosDesdeNube();

        if (!cargadoDeNube) {
            cargarDatos();
        }

        if (mostrarAviso) {
            alert(cargadoDeNube
                ? "Datos cargados desde la nube"
                : "Datos cargados desde este dispositivo.");
        }
        actualizarEstadoGuardado(
            cargadoDeNube ? "Datos cargados desde la nube" : "Datos cargados desde este dispositivo",
            cargadoDeNube ? "nube" : "local"
        );
    }

    async function cargarDatosDesdeNube() {
        if (!supabaseClient) return false;

        const user = await actualizarEstadoSesion();
        const periodo = obtenerPeriodo();

        if (!user || !periodo) return false;

        const { data, error } = await supabaseClient
            .from("jornadas")
            .select("datos, observaciones_finales")
            .eq("user_id", user.id)
            .eq("periodo", periodo)
            .maybeSingle();

        if (error || !data) return false;

        guardarDatosLocales(periodo, data.datos || [], data.observaciones_finales || "");
        periodoEnPantalla = periodo;
        cargarDatos();
        hayCambiosLocalesPendientes = false;
        return true;
    }

    async function cargarNubeAutomaticamente() {
        if (hayCambiosLocalesPendientes || cargaAutomaticaEnCurso) return;

        const user = await actualizarEstadoSesion();
        if (!user) return;

        cargaAutomaticaEnCurso = true;
        try {
            await cargarDatosGuardados(false);
        } finally {
            cargaAutomaticaEnCurso = false;
        }
    }

    function formatearFecha(fecha) {
        return `${String(fecha.getDate()).padStart(2, "0")}/${String(fecha.getMonth() + 1).padStart(2, "0")}/${fecha.getFullYear()}`;
    }

    function nombreDia(fecha) {
        return ["Domingo", "Lunes", "Martes", "Miercoles", "Jueves", "Viernes", "Sabado"][fecha.getDay()];
    }

    function esFinSemana(fecha) {
        return fecha.getDay() === 0 || fecha.getDay() === 6;
    }
});
