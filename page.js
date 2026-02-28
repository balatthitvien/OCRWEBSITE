/***********************
 * TAB SWITCH (3 TABS)
 ***********************/
const imageOCR = document.getElementById("imageOCR");
const cameraOCR = document.getElementById("cameraOCR");
const pdfOCR = document.getElementById("pdfOCR");

const btnImage = document.getElementById("btnImage");
const btnCamera = document.getElementById("btnCamera");
const btnPDF = document.getElementById("btnPDF");

const tabs = [imageOCR, cameraOCR, pdfOCR];
const buttons = [btnImage, btnCamera, btnPDF];

function switchTab(targetTab, targetBtn) {
    tabs.forEach(tab => tab.classList.remove("active"));
    buttons.forEach(btn => btn.classList.remove("active"));

    targetTab.classList.add("active");
    targetBtn.classList.add("active");
}

btnImage.onclick = () => switchTab(imageOCR, btnImage);
btnCamera.onclick = () => switchTab(cameraOCR, btnCamera);
btnPDF.onclick = () => switchTab(pdfOCR, btnPDF);

/***********************
 * IMAGE OCR
 ***********************/
const fileIn = document.getElementById("fileIn");
const preview = document.getElementById("preview");
const imageTextOut = document.getElementById("imageTextOut");
const langSelect = document.getElementById("lang");

let currentImageFile = null;
let ocrResult = null;

fileIn.onchange = async () => {
    const img = fileIn.files[0];
    if (!img) return;

    currentImageFile = img;
    preview.src = URL.createObjectURL(img);
    preview.style.display = "block";

    imageTextOut.value = "⏳ Đang OCR...";

    ocrResult = await Tesseract.recognize(
        img,
        langSelect.value
    );

    imageTextOut.value = ocrResult.data.text || "❌ Không có dữ liệu";
};

/***********************
 * WEBCAM OCR (MULTI CAMERA)
 ***********************/
const camera = document.getElementById("camera");
const cameraTextOut = document.getElementById("cameraTextOut");
const startBtn = document.getElementById("startOCR");
const stopBtn = document.getElementById("stopOCR");
const camStatus = document.getElementById("camStatus");
const cameraSelect = document.getElementById("cameraSelect");
const ocrIntervalSelect = document.getElementById("ocrIntervalSelect");
let currentStream = null;
let ocrInterval = null;

/* Load camera list */
async function loadCameras() {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const cameras = devices.filter(d => d.kind === "videoinput");

    cameraSelect.innerHTML = "";

    cameras.forEach((cam, i) => {
        const opt = document.createElement("option");
        opt.value = cam.deviceId;
        opt.textContent = cam.label || `Camera ${i + 1}`;
        cameraSelect.appendChild(opt);
    });
}

/* Start selected camera */
async function startCamera(deviceId) {
    if (currentStream) {
        currentStream.getTracks().forEach(t => t.stop());
    }

    const stream = await navigator.mediaDevices.getUserMedia({
        video: { deviceId: { exact: deviceId } }
    });

    currentStream = stream;
    camera.srcObject = stream;
}

cameraSelect.onchange = () => startCamera(cameraSelect.value);

/* Init camera */
(async function initCamera() {
    await navigator.mediaDevices.getUserMedia({ video: true });
    await loadCameras();
    if (cameraSelect.value) {
        await startCamera(cameraSelect.value);
    }
})();

/***********************
 * WEBCAM OCR CONTROL
 ***********************/
let isRunning = false;
let intervalTime = 5000;

startBtn.onclick = () => {
    intervalTime = parseInt(ocrIntervalSelect.value);

    if (isRunning) return;

    isRunning = true;
    camStatus.textContent = `🔍 OCR mỗi ${intervalTime / 1000} giây`;
    cameraTextOut.value = "";

    runCameraLoop();
};

stopBtn.onclick = () => {
    isRunning = false;
    camStatus.textContent = "⏹ Đã dừng";
};

async function runCameraLoop() {
    if (!isRunning) return;

    if (camera.videoWidth === 0) {
        setTimeout(runCameraLoop, intervalTime);
        return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = camera.videoWidth;
    canvas.height = camera.videoHeight;

    const ctx = canvas.getContext("2d");
    ctx.drawImage(camera, 0, 0);

    const result = await Tesseract.recognize(
        canvas,
        "vie+eng"
    );

    cameraTextOut.value = result.data.text || "";

    // Đợi xong mới chờ tiếp
    setTimeout(runCameraLoop, intervalTime);
}

ocrIntervalSelect.onchange = () => {
    intervalTime = parseInt(ocrIntervalSelect.value);
    if (isRunning) {
        camStatus.textContent = `🔍 OCR mỗi ${intervalTime / 1000} giây`;
    }
};
function exportWebcamPDF() {
    const text = cameraTextOut.value;

    if (!text.trim()) {
        alert("Chưa có nội dung OCR từ webcam");
        return;
    }

    pdfMake.createPdf({
        pageSize: "A4",
        pageMargins: [40, 60, 40, 60],
        content: [
            {
                text: text,
                fontSize: 12
            }
        ]
    }).download(`webcam_ocr_${Date.now()}.pdf`);
}
document.getElementById("exportCameraPDF").onclick = exportWebcamPDF;
/***********************
 * COMMON HELPERS
 ***********************/
function getTimeFilename(prefix) {
    return `${prefix}_${Date.now()}.pdf`;
}

function fileToBase64(file) {
    return new Promise((res, rej) => {
        const reader = new FileReader();
        reader.onload = () => res(reader.result);
        reader.onerror = rej;
        reader.readAsDataURL(file);
    });
}

/***********************
 * IMAGE -> SEARCHABLE PDF
 ***********************/
async function exportBoundingBoxPDF() {
    if (!currentImageFile || !ocrResult) {
        alert("Chưa có ảnh hoặc OCR");
        return;
    }

    const imgBase64 = await fileToBase64(currentImageFile);

    const img = new Image();
    img.src = imgBase64;
    await img.decode();

    const pageWidth = 595;
    const scale = pageWidth / img.width;
    const pageHeight = img.height * scale;

    const content = [
        {
            image: imgBase64,
            width: pageWidth,
            absolutePosition: { x: 0, y: 0 }
        }
    ];

    ocrResult.data.words.forEach(w => {
        if (!w.text.trim()) return;
        content.push({
            text: w.text,
            fontSize: (w.bbox.y1 - w.bbox.y0) * scale,
            absolutePosition: {
                x: w.bbox.x0 * scale,
                y: w.bbox.y0 * scale
            },
            opacity: 0
        });
    });

    pdfMake.createPdf({
        pageSize: { width: pageWidth, height: pageHeight },
        pageMargins: [0, 0, 0, 0],
        content
    }).download(getTimeFilename("image_ocr"));
}

document.getElementById("exportImagePDF").onclick = exportBoundingBoxPDF;

/***********************
 * PDF OCR – FILE LIST
 ***********************/
const pdfFileInput = document.getElementById("pdfFile");
const pdfFileList = document.getElementById("pdfFileList");
const pdfLang = document.getElementById("pdfLang");

let pdfFiles = []; // { file, text, done, progress}

/* Khi chọn file */
pdfFileInput.onchange = () => {
    const files = Array.from(pdfFileInput.files);

    files.forEach(file => {
        pdfFiles.push({
            file,
            text: "",
            done: false
        });
    });

    renderPdfList();
    pdfFileInput.value = ""; // reset input
};

/* Render danh sách */
function renderPdfList() {
    pdfFileList.innerHTML = "";

    pdfFiles.forEach((item, index) => {
        const div = document.createElement("div");
        div.className = "pdf-item";

        let actionHTML = "";

        if (item.done) {
            actionHTML = `
                <span class="pdf-status done">Completed ✅</span>
                <button class="btn-download">Download</button>
            `;
        } else if (item.progress > 0) {
            actionHTML = `
                <span class="pdf-status converting">
                    Converting… ${item.progress}%
                </span>
                <button class="btn-convert" disabled>Convert PDF</button>
            `;
        } else {
            actionHTML = `
                <button class="btn-convert">Convert PDF</button>
            `;
        }

        div.innerHTML = `
            <span class="pdf-name">${item.file.name}</span>
            <div class="pdf-actions">
                ${actionHTML}
                <button class="btn-delete">Delete</button>
            </div>
        `;

        /* Convert */
        div.querySelector(".btn-convert")?.addEventListener("click", () => {
            runPdfOCR(item, index);
        });

        /* Download */
        div.querySelector(".btn-download")?.addEventListener("click", () => {
            downloadPdfOCR(item);
        });

        /* Delete */
        div.querySelector(".btn-delete").addEventListener("click", () => {
            pdfFiles.splice(index, 1);
            renderPdfList();
        });

        pdfFileList.appendChild(div);
    });
}


/***********************
 * OCR PDF MULTI PAGE
 ***********************/
async function runPdfOCR(item) {
    const file = item.file;
    item.pages = [];
    item.progress = 0;
    item.done = false;
    renderPdfList();

    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    const totalPages = pdf.numPages;

    for (let i = 1; i <= totalPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 2 });

        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;

        const ctx = canvas.getContext("2d");
        await page.render({ canvasContext: ctx, viewport }).promise;

        const result = await Tesseract.recognize(
            canvas,
            pdfLang.value
        );

        const imgBase64 = canvas.toDataURL("image/png");

        item.pages.push({
            imgBase64,
            width: canvas.width,
            height: canvas.height,
            words: result.data.words || []
        });

        item.progress = Math.round((i / totalPages) * 100);
        renderPdfList();
    }

    item.done = true;
    item.progress = 100;
    renderPdfList();
}


/***********************
 * DOWNLOAD OCR RESULT
 ***********************/
function downloadPdfOCR(item) {
    if (!item.pages || item.pages.length === 0) {
        alert("Chưa có dữ liệu OCR");
        return;
    }

    const pdfContent = [];

    item.pages.forEach((page, index) => {
        const pageWidth = 595; // A4 width
        const scale = pageWidth / page.width;
        const pageHeight = page.height * scale;

        if (index > 0) {
            pdfContent.push({ text: "", pageBreak: "before" });
        }

        // Ảnh gốc
        pdfContent.push({
            image: page.imgBase64,
            width: pageWidth,
            absolutePosition: { x: 0, y: 0 }
        });

        // Text OCR ẩn
        page.words.forEach(w => {
            if (!w.text.trim()) return;

            pdfContent.push({
                text: w.text,
                fontSize: (w.bbox.y1 - w.bbox.y0) * scale,
                absolutePosition: {
                    x: w.bbox.x0 * scale,
                    y: w.bbox.y0 * scale
                },
                opacity: 0
            });
        });
    });

    pdfMake.createPdf({
        pageMargins: [0, 0, 0, 0],
        content: pdfContent
    }).download(`searchable_pdf_ocr_${Date.now()}.pdf`);
}
