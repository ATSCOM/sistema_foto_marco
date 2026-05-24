const video = document.getElementById("video");
const canvas = document.getElementById("canvas");
const resultImage = document.getElementById("resultImage");

const openCameraBtn = document.getElementById("openCameraBtn");
const switchCameraBtn = document.getElementById("switchCameraBtn");
const takePhotoBtn = document.getElementById("takePhotoBtn");
const downloadBtn = document.getElementById("downloadBtn");
const retakeBtn = document.getElementById("retakeBtn");
const cameraCard = document.querySelector(".camera-card");

const CACHE_VERSION = window.APP_CACHE_VERSION || Date.now().toString();
const FRAME_PATH = `assets/marco.png?v=${CACHE_VERSION}`;

let stream = null;
let currentFacingMode = "environment";

const frameImage = new Image();
frameImage.src = FRAME_PATH;

openCameraBtn.addEventListener("click", openCamera);
takePhotoBtn.addEventListener("click", takePhoto);
retakeBtn.addEventListener("click", resetView);

switchCameraBtn.addEventListener("click", async () => {
    currentFacingMode =
        currentFacingMode === "environment"
            ? "user"
            : "environment";

    await openCamera();
});

/*
  En Android Chrome algunos equipos permiten reenfocar tocando la vista previa.
  En iPhone Safari puede ignorarlo, pero no rompe nada.
*/
cameraCard?.addEventListener("click", async (event) => {
    if (video.hidden) return;
    if (event.target.closest("button")) return;

    await refocusCamera();
});

async function openCamera() {
    try {
        stopCamera();

        const constraints = await getBestCameraConstraints();

        stream = await navigator.mediaDevices.getUserMedia(constraints);

        video.srcObject = stream;

        await video.play();

        applyVideoPreviewOrientation();

        /*
          Primer ajuste de cámara.
          Luego se repite un par de veces porque algunos Android tardan
          en estabilizar enfoque/exposición después de abrir la cámara.
        */
        await improveCameraFocus();

        setTimeout(() => improveCameraFocus(), 700);
        setTimeout(() => improveCameraFocus(), 1500);

        video.hidden = false;
        resultImage.hidden = true;

        openCameraBtn.hidden = true;
        switchCameraBtn.hidden = false;
        takePhotoBtn.hidden = false;
        downloadBtn.hidden = true;
        retakeBtn.hidden = true;

    } catch (error) {
        alert("No se pudo abrir la cámara. Revisa permisos y usa HTTPS.");
        console.error(error);
    }
}

async function getBestCameraConstraints() {
    const baseConstraints = {
        audio: false,
        video: {
            facingMode: {
                ideal: currentFacingMode
            },
            width: {
                ideal: 1920
            },
            height: {
                ideal: 1080
            },
            frameRate: {
                ideal: 30,
                max: 30
            }
        }
    };

    if (currentFacingMode === "user") {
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

        const backCamera = videoDevices.find((device) => {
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
        });

        if (backCamera) {
            return {
                audio: false,
                video: {
                    deviceId: {
                        exact: backCamera.deviceId
                    },
                    width: {
                        ideal: 1920
                    },
                    height: {
                        ideal: 1080
                    },
                    frameRate: {
                        ideal: 30,
                        max: 30
                    }
                }
            };
        }

        return baseConstraints;

    } catch (error) {
        console.warn("No se pudo seleccionar cámara específica. Usando cámara por defecto.", error);

        return baseConstraints;
    }
}

async function improveCameraFocus() {
    const track = stream?.getVideoTracks?.()[0];

    if (!track) return;

    const capabilities = track.getCapabilities ? track.getCapabilities() : {};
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
    if (currentFacingMode === "environment" && capabilities.zoom) {
        const minZoom = capabilities.zoom.min || 1;
        const maxZoom = capabilities.zoom.max || 1;

        const desiredZoom = Math.min(Math.max(1.15, minZoom), maxZoom);

        advancedConstraints.push({
            zoom: desiredZoom
        });
    }

    if (!advancedConstraints.length) return;

    try {
        await track.applyConstraints({
            advanced: advancedConstraints
        });
    } catch (error) {
        console.warn("El navegador no permitió ajustar enfoque/exposición/zoom.", error);
    }
}

async function refocusCamera() {
    const track = stream?.getVideoTracks?.()[0];

    if (!track) return;

    const capabilities = track.getCapabilities ? track.getCapabilities() : {};
    const settings = track.getSettings ? track.getSettings() : {};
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

            /*
              Después del single-shot, volvemos a continuo para que no quede congelado.
            */
            if (capabilities.focusMode?.includes("continuous")) {
                setTimeout(() => {
                    track.applyConstraints({
                        advanced: [
                            {
                                focusMode: "continuous"
                            }
                        ]
                    }).catch(() => { });
                }, 900);
            }

            return;
        } catch (error) {
            console.warn("No se pudo reenfocar con focusMode.", error);
        }
    }

    /*
      Plan B: micro-ajuste de zoom.
      En algunos Android esto fuerza al sensor a recalcular foco.
    */
    if (currentFacingMode === "environment" && capabilities.zoom) {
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

            setTimeout(() => {
                track.applyConstraints({
                    advanced: [
                        {
                            zoom: currentZoom
                        }
                    ]
                }).catch(() => { });
            }, 180);
        } catch (error) {
            console.warn("No se pudo hacer micro-ajuste de zoom para enfoque.", error);
        }
    }
}

async function takePhoto() {
    try {
        await ensureFrameLoaded();

        const outputWidth = frameImage.width;
        const outputHeight = frameImage.height;

        canvas.width = outputWidth;
        canvas.height = outputHeight;

        const ctx = canvas.getContext("2d");

        drawVideoCover(
            ctx,
            video,
            0,
            0,
            outputWidth,
            outputHeight
        );

        ctx.drawImage(
            frameImage,
            0,
            0,
            outputWidth,
            outputHeight
        );

        const finalImage = canvas.toDataURL("image/png");

        resultImage.src = finalImage;
        downloadBtn.href = finalImage;

        video.hidden = true;
        resultImage.hidden = false;

        switchCameraBtn.hidden = true;
        takePhotoBtn.hidden = true;
        downloadBtn.hidden = false;
        retakeBtn.hidden = false;

        stopCamera();

    } catch (error) {
        alert("No se pudo generar la foto. Revisa que el marco PNG exista.");
        console.error(error);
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

    if (currentFacingMode === "user") {
        ctx.save();

        ctx.translate(width, 0);
        ctx.scale(-1, 1);

        ctx.drawImage(
            video,
            sx,
            sy,
            sw,
            sh,
            x,
            y,
            width,
            height
        );

        ctx.restore();

        return;
    }

    ctx.drawImage(
        video,
        sx,
        sy,
        sw,
        sh,
        x,
        y,
        width,
        height
    );
}

function ensureFrameLoaded() {
    if (frameImage.complete && frameImage.naturalWidth > 0) {
        return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
        frameImage.onload = resolve;
        frameImage.onerror = reject;
    });
}

function resetView() {
    resultImage.hidden = true;
    downloadBtn.hidden = true;
    retakeBtn.hidden = true;

    openCamera();
}

function stopCamera() {
    if (!stream) return;

    stream.getTracks().forEach((track) => track.stop());

    stream = null;
}

function applyVideoPreviewOrientation() {
    if (currentFacingMode === "user") {
        video.style.transform = "scaleX(-1)";
    } else {
        video.style.transform = "none";
    }
}