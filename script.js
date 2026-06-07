const DEFAULT_CONFIG = {
    cacheVersion: Date.now().toString(),
    framePath: "assets/marco.png",
    outputFileName: "foto-marco-ibero.png",
    preferredWidth: 1920,
    preferredHeight: 1080,
    preferredFrameRate: 30,
    focusRetries: [700, 1500]
};

const appConfig = {
    ...DEFAULT_CONFIG,
    ...(window.APP_CONFIG || {})
};

const ui = {
    video: document.getElementById("video"),
    canvas: document.getElementById("canvas"),
    resultImage: document.getElementById("resultImage"),
    openCameraBtn: document.getElementById("openCameraBtn"),
    switchCameraBtn: document.getElementById("switchCameraBtn"),
    takePhotoBtn: document.getElementById("takePhotoBtn"),
    downloadBtn: document.getElementById("downloadBtn"),
    retakeBtn: document.getElementById("retakeBtn"),
    cameraCard: document.querySelector(".camera-card"),
    statusMessage: document.getElementById("statusMessage")
};

const state = {
    stream: null,
    facingMode: "environment",
    isBusy: false
};

const frameImage = new Image();
frameImage.decoding = "async";
frameImage.src = buildVersionedPath(appConfig.framePath);

bindEvents();
validateInitialSupport();

function bindEvents() {
    ui.openCameraBtn?.addEventListener("click", openCamera);
    ui.takePhotoBtn?.addEventListener("click", takePhoto);
    ui.retakeBtn?.addEventListener("click", resetView);
    ui.switchCameraBtn?.addEventListener("click", switchCamera);

    /*
      En Android Chrome algunos equipos permiten reenfocar tocando la vista previa.
      En iPhone Safari puede ignorarlo, pero no rompe nada.
    */
    ui.cameraCard?.addEventListener("click", async (event) => {
        if (ui.video.hidden) return;
        if (event.target.closest("button")) return;

        await refocusCamera();
    });
}

function validateInitialSupport() {
    if (isCameraSupported()) return;

    setStatus(
        "Este navegador no expone la API de cámara. Usa Chrome, Edge o Safari actualizado y abre el sitio por HTTPS o localhost.",
        "error"
    );

    ui.openCameraBtn.disabled = true;
}

function buildVersionedPath(path) {
    const separator = path.includes("?") ? "&" : "?";

    return `${path}${separator}v=${encodeURIComponent(appConfig.cacheVersion)}`;
}

function isCameraSupported() {
    return Boolean(navigator.mediaDevices?.getUserMedia);
}

async function openCamera() {
    if (!isCameraSupported()) {
        validateInitialSupport();
        return;
    }

    try {
        setBusy(true, "Abriendo cámara...");
        stopCamera();

        const constraints = await getBestCameraConstraints();

        state.stream = await navigator.mediaDevices.getUserMedia(constraints);
        ui.video.srcObject = state.stream;

        await ui.video.play();

        applyVideoPreviewOrientation();
        await improveCameraFocus();
        scheduleFocusImprovements();

        setViewState("preview");
        setStatus("Cámara activa. Toca la vista previa para intentar reenfocar.", "success");
    } catch (error) {
        setViewState("idle");
        handleCameraError(error, "No se pudo abrir la cámara. Revisa permisos y usa HTTPS o localhost.");
    } finally {
        setBusy(false);
    }
}

async function switchCamera() {
    if (state.isBusy) return;

    state.facingMode = state.facingMode === "environment" ? "user" : "environment";

    await openCamera();
}

async function getBestCameraConstraints() {
    const baseConstraints = createVideoConstraints();

    if (state.facingMode === "user") {
        return baseConstraints;
    }

    try {
        /*
          Pedimos permiso temporal para que algunos navegadores permitan leer
          nombres de cámaras. Esto ayuda a evitar lentes ultra-wide cuando aparecen.
        */
        const tempStream = await navigator.mediaDevices.getUserMedia(baseConstraints);

        tempStream.getTracks().forEach((track) => track.stop());

        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter((device) => device.kind === "videoinput");
        const backCamera = videoDevices.find(isPreferredBackCamera);

        if (!backCamera) return baseConstraints;

        return {
            audio: false,
            video: {
                deviceId: {
                    exact: backCamera.deviceId
                },
                width: {
                    ideal: appConfig.preferredWidth
                },
                height: {
                    ideal: appConfig.preferredHeight
                },
                frameRate: {
                    ideal: appConfig.preferredFrameRate,
                    max: appConfig.preferredFrameRate
                }
            }
        };
    } catch (error) {
        console.warn("No se pudo seleccionar cámara específica. Usando cámara por defecto.", error);

        return baseConstraints;
    }
}

function createVideoConstraints() {
    return {
        audio: false,
        video: {
            facingMode: {
                ideal: state.facingMode
            },
            width: {
                ideal: appConfig.preferredWidth
            },
            height: {
                ideal: appConfig.preferredHeight
            },
            frameRate: {
                ideal: appConfig.preferredFrameRate,
                max: appConfig.preferredFrameRate
            }
        }
    };
}

function isPreferredBackCamera(device) {
    const label = device.label.toLowerCase();

    const isBack =
        label.includes("back") ||
        label.includes("rear") ||
        label.includes("trasera");

    const isBadLens =
        label.includes("ultra") ||
        label.includes("wide") ||
        label.includes("gran angular") ||
        label.includes("desk");

    return isBack && !isBadLens;
}

function scheduleFocusImprovements() {
    appConfig.focusRetries.forEach((delay) => {
        window.setTimeout(() => improveCameraFocus(), delay);
    });
}

async function improveCameraFocus() {
    const track = getActiveVideoTrack();

    if (!track) return;

    const capabilities = getTrackCapabilities(track);
    const advancedConstraints = [];

    /*
      Android Chrome suele soportar mejor estos modos.
      iPhone Safari puede ignorarlos.
    */
    if (capabilities.focusMode?.includes("continuous")) {
        advancedConstraints.push({
            focusMode: "continuous"
        });
    } else if (capabilities.focusMode?.includes("single-shot")) {
        advancedConstraints.push({
            focusMode: "single-shot"
        });
    }

    if (capabilities.exposureMode?.includes("continuous")) {
        advancedConstraints.push({
            exposureMode: "continuous"
        });
    }

    if (capabilities.whiteBalanceMode?.includes("continuous")) {
        advancedConstraints.push({
            whiteBalanceMode: "continuous"
        });
    }

    /*
      Zoom leve solo en cámara trasera.
      Ayuda cuando el celular escoge una lente muy angular que enfoca mal de cerca.
    */
    if (state.facingMode === "environment" && capabilities.zoom) {
        advancedConstraints.push({
            zoom: getSafeZoomValue(capabilities, 1.15)
        });
    }

    await applyAdvancedConstraints(track, advancedConstraints, "El navegador no permitió ajustar enfoque/exposición/zoom.");
}

async function refocusCamera() {
    const track = getActiveVideoTrack();

    if (!track) return;

    setStatus("Intentando reenfocar la cámara...", "info");

    const capabilities = getTrackCapabilities(track);
    const settings = getTrackSettings(track);
    const advancedConstraints = [];

    /*
      Reenfoque manual por toque.
      En Android funciona en varios equipos; en iPhone puede no hacer nada.
    */
    if (capabilities.focusMode?.includes("single-shot")) {
        advancedConstraints.push({
            focusMode: "single-shot"
        });
    } else if (capabilities.focusMode?.includes("continuous")) {
        advancedConstraints.push({
            focusMode: "continuous"
        });
    }

    if (advancedConstraints.length) {
        try {
            await track.applyConstraints({
                advanced: advancedConstraints
            });

            restoreContinuousFocus(track, capabilities);
            setStatus("Reenfoque solicitado.", "success");

            return;
        } catch (error) {
            console.warn("No se pudo reenfocar con focusMode.", error);
        }
    }

    await nudgeZoomForFocus(track, capabilities, settings);
}

function restoreContinuousFocus(track, capabilities) {
    if (!capabilities.focusMode?.includes("continuous")) return;

    window.setTimeout(() => {
        track.applyConstraints({
            advanced: [
                {
                    focusMode: "continuous"
                }
            ]
        }).catch(() => { });
    }, 900);
}

async function nudgeZoomForFocus(track, capabilities, settings) {
    /*
      Plan B: micro-ajuste de zoom.
      En algunos Android esto fuerza al sensor a recalcular foco.
    */
    if (state.facingMode !== "environment" || !capabilities.zoom) {
        setStatus("El navegador no permite reenfoque manual en este equipo.", "info");
        return;
    }

    const minZoom = capabilities.zoom.min || 1;
    const maxZoom = capabilities.zoom.max || 1;
    const step = capabilities.zoom.step || 0.1;
    const currentZoom = settings.zoom || minZoom;
    const nudgedZoom = Math.min(currentZoom + step, maxZoom);

    try {
        await track.applyConstraints({
            advanced: [
                {
                    zoom: nudgedZoom
                }
            ]
        });

        window.setTimeout(() => {
            track.applyConstraints({
                advanced: [
                    {
                        zoom: currentZoom
                    }
                ]
            }).catch(() => { });
        }, 180);

        setStatus("Reenfoque solicitado mediante ajuste de zoom.", "success");
    } catch (error) {
        console.warn("No se pudo hacer micro-ajuste de zoom para enfoque.", error);
        setStatus("El navegador no permitió ajustar el enfoque.", "error");
    }
}

async function takePhoto() {
    try {
        setBusy(true, "Generando foto...");
        await ensureFrameLoaded();
        validateVideoReady();

        const outputWidth = frameImage.width;
        const outputHeight = frameImage.height;

        ui.canvas.width = outputWidth;
        ui.canvas.height = outputHeight;

        const ctx = ui.canvas.getContext("2d");

        drawVideoCover(ctx, ui.video, 0, 0, outputWidth, outputHeight);
        ctx.drawImage(frameImage, 0, 0, outputWidth, outputHeight);

        const finalImage = ui.canvas.toDataURL("image/png");

        ui.resultImage.src = finalImage;
        ui.downloadBtn.href = finalImage;
        ui.downloadBtn.download = appConfig.outputFileName;

        setViewState("result");
        stopCamera();
        setStatus("Foto generada correctamente. Ya puedes descargarla.", "success");
    } catch (error) {
        handleCameraError(error, "No se pudo generar la foto. Revisa que el marco PNG exista y que la cámara esté activa.");
    } finally {
        setBusy(false);
    }
}

function drawVideoCover(ctx, video, x, y, width, height) {
    const videoRatio = video.videoWidth / video.videoHeight;
    const canvasRatio = width / height;

    let sx;
    let sy;
    let sw;
    let sh;

    if (videoRatio > canvasRatio) {
        sh = video.videoHeight;
        sw = sh * canvasRatio;
        sx = (video.videoWidth - sw) / 2;
        sy = 0;
    } else {
        sw = video.videoWidth;
        sh = sw / canvasRatio;
        sx = 0;
        sy = (video.videoHeight - sh) / 2;
    }

    if (state.facingMode === "user") {
        ctx.save();
        ctx.translate(width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, sx, sy, sw, sh, x, y, width, height);
        ctx.restore();

        return;
    }

    ctx.drawImage(video, sx, sy, sw, sh, x, y, width, height);
}

function ensureFrameLoaded() {
    if (frameImage.complete && frameImage.naturalWidth > 0) {
        return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
        frameImage.onload = resolve;
        frameImage.onerror = () => reject(new Error(`No se pudo cargar el marco: ${appConfig.framePath}`));
    });
}

function validateVideoReady() {
    if (!ui.video.videoWidth || !ui.video.videoHeight) {
        throw new Error("La cámara todavía no tiene un fotograma disponible.");
    }
}

function resetView() {
    setViewState("idle");
    openCamera();
}

function stopCamera() {
    if (!state.stream) return;

    state.stream.getTracks().forEach((track) => track.stop());
    state.stream = null;
}

function applyVideoPreviewOrientation() {
    ui.video.style.transform = state.facingMode === "user" ? "scaleX(-1)" : "none";
}

function getActiveVideoTrack() {
    return state.stream?.getVideoTracks?.()[0] || null;
}

function getTrackCapabilities(track) {
    return track.getCapabilities ? track.getCapabilities() : {};
}

function getTrackSettings(track) {
    return track.getSettings ? track.getSettings() : {};
}

function getSafeZoomValue(capabilities, desiredZoom) {
    const minZoom = capabilities.zoom.min || 1;
    const maxZoom = capabilities.zoom.max || 1;

    return Math.min(Math.max(desiredZoom, minZoom), maxZoom);
}

async function applyAdvancedConstraints(track, advancedConstraints, warningMessage) {
    if (!advancedConstraints.length) return;

    try {
        await track.applyConstraints({
            advanced: advancedConstraints
        });
    } catch (error) {
        console.warn(warningMessage, error);
    }
}

function setViewState(viewState) {
    const isPreview = viewState === "preview";
    const isResult = viewState === "result";

    ui.cameraCard.classList.toggle("is-previewing", isPreview);
    ui.cameraCard.classList.toggle("has-result", isResult);

    ui.video.hidden = !isPreview;
    ui.resultImage.hidden = !isResult;

    ui.openCameraBtn.hidden = isPreview || isResult;
    ui.switchCameraBtn.hidden = !isPreview;
    ui.takePhotoBtn.hidden = !isPreview;
    ui.downloadBtn.hidden = !isResult;
    ui.retakeBtn.hidden = !isResult;
}

function setBusy(isBusy, message = "") {
    state.isBusy = isBusy;

    [
        ui.openCameraBtn,
        ui.switchCameraBtn,
        ui.takePhotoBtn,
        ui.retakeBtn
    ].forEach((button) => {
        if (button) button.disabled = isBusy;
    });

    ui.downloadBtn.toggleAttribute("aria-disabled", isBusy);

    if (message) setStatus(message, "info");
}

function setStatus(message, type = "info") {
    if (!ui.statusMessage) return;

    ui.statusMessage.textContent = message;
    ui.statusMessage.dataset.type = type;
    ui.statusMessage.hidden = !message;
}

function handleCameraError(error, userMessage) {
    console.error(error);
    setStatus(userMessage, "error");
}
