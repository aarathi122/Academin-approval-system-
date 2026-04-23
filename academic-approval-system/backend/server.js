const express = require("express");
const axios = require("axios");
const cors = require("cors");
const multer = require("multer");
const fs = require("fs");
const pdfjsLib = require("pdfjs-dist/legacy/build/pdf.js");

const app = express();
app.use(cors());
app.use(express.json());

// file upload config
const upload = multer({ dest: "uploads/" });


// 🔧 Extract text from PDF
async function extractTextFromPDF(filePath) {
    const data = new Uint8Array(fs.readFileSync(filePath));

    const pdf = await pdfjsLib.getDocument({ data }).promise;

    let text = "";

    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();

        const pageText = content.items.map(item => item.str).join(" ");
        text += pageText + " ";
    }

    return text;
}


// 🔧 Extract numbers using keywords
function extract(text, keyword) {
    const regex = new RegExp(`${keyword}\\s*:?\\s*(\\d+)`, "i");
    const match = text.match(regex);
    return match ? parseInt(match[1]) : 0;
}


// 🚀 PDF Upload Route
app.post("/api/upload-pdf", upload.single("file"), async (req, res) => {
    try {
        const text = await extractTextFromPDF(req.file.path);

        const data = {
            Female: extract(text, "Female"),
            InState: extract(text, "InState"),
            OutState: extract(text, "OutState"),
            OutCountry: extract(text, "OutCountry"),
            EconBackward: extract(text, "EconBackward"),
            SCSTOBC: extract(text, "SCSTOBC"),
            "Students Placed": extract(text, "Placed"),
            "Median Salary": extract(text, "Salary"),
            "PhD Faculty": extract(text, "PhD"),
            "Research Output": extract(text, "Research")
        };

        const response = await axios.post(
            "http://localhost:5000/api/predict",
            data
        );

        fs.unlinkSync(req.file.path); // delete file

        res.json({
            extracted_data: data,
            prediction: response.data
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "PDF processing failed" });
    }
});


// 🚀 Simple direct prediction (optional)
app.post("/api/predict", async (req, res) => {
    try {
        const response = await axios.post(
            "http://localhost:5000/api/predict",
            req.body
        );
        res.json(response.data);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Python API error" });
    }
});


// 🚀 Start server
app.listen(3000, () => {
    console.log("🚀 Node server running on port 3000");
});