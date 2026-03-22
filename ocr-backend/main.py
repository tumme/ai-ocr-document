"""
Python OCR Backend for Invoice Processing
Uses FastAPI, PyMuPDF, pytesseract, and OpenAI client for LM Studio
"""

import io
import json
import re
import time
from typing import Any

from json_repair import repair_json

import fitz  # PyMuPDF
import pytesseract
from fastapi import FastAPI, File, UploadFile, HTTPException, Form
from fastapi.middleware.cors import CORSMiddleware
from openai import OpenAI
from PIL import Image, ImageOps

app = FastAPI(title="Invoice OCR Backend")

# Enable CORS for Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure LM Studio client
client = OpenAI(
    base_url="http://localhost:1234/v1",
    api_key="lm-studio",
)


import base64

def encode_image(image_bytes: bytes) -> str:
    """Encode image bytes to base64 string."""
    return base64.b64encode(image_bytes).decode("utf-8")


def extract_content_with_vision(file_bytes: bytes, is_pdf: bool) -> list[dict[str, Any]]:
    """
    Process PDF or Image and prepare high-res content for VLM.
    Renders PDF pages to 4x scale images for maximum visual clarity.
    """
    messages_content = []
    
    if is_pdf:
        doc = fitz.open(stream=file_bytes, filetype="pdf")
        print(f"Vision Processing: {len(doc)} pages")
        
        for page_num in range(len(doc)):
            page = doc[page_num]
            # Reduced resolution (2x scale) for faster processing while maintaining readability
            mat = fitz.Matrix(2.0, 2.0)
            pix = page.get_pixmap(matrix=mat)
            # Use JPEG for smaller payload
            img_bytes = pix.tobytes("jpeg")
            
            base64_image = encode_image(img_bytes)
            messages_content.append({
                "type": "text",
                "text": f"--- Page {page_num + 1} Image ---"
            })
            messages_content.append({
                "type": "image_url",
                "image_url": { "url": f"data:image/jpeg;base64,{base64_image}" }
            })
        doc.close()
    else:
        # Original image processing
        img = Image.open(io.BytesIO(file_bytes))
        img = ImageOps.exif_transpose(img)
        
        # Resize if image is too large (max dimension 1600px for Qwen-VL efficiency)
        max_size = 1600
        if max(img.size) > max_size:
            ratio = max_size / max(img.size)
            new_size = (int(img.size[0] * ratio), int(img.size[1] * ratio))
            img = img.resize(new_size, Image.Resampling.LANCZOS)
            print(f"Resized image to {new_size}")

        # Convert RGBA to RGB if necessary (JPEG doesn't support transparency)
        if img.mode == 'RGBA':
            # Create a white background for transparency
            background = Image.new('RGB', img.size, (255, 255, 255))
            background.paste(img, mask=img.split()[-1])  # Use alpha channel as mask
            img = background
        elif img.mode != 'RGB':
            img = img.convert('RGB')

        # Convert back to bytes as JPEG for smaller payload
        img_byte_arr = io.BytesIO()
        img.save(img_byte_arr, format='JPEG', quality=85)
        img_bytes = img_byte_arr.getvalue()
        
        base64_image = encode_image(img_bytes)
        messages_content.append({
            "type": "image_url",
            "image_url": { "url": f"data:image/jpeg;base64,{base64_image}" }
        })
        
    return messages_content


@app.post("/process")
async def process_file(
    file: UploadFile = File(...), 
    doc_type: str = Form("invoice"),
    model: str = Form("qwen/qwen3-vl-2b")
) -> dict[str, Any]:
    """Process an uploaded PDF or image file using the Optimized Vision Flow (Option A)."""
    start_time = time.time()
    print(f"Processing file: {file.filename} ({file.content_type})")
    
    try:
        file_bytes = await file.read()
        
        # Determine file type
        is_pdf = file.content_type == "application/pdf" or (file.filename and file.filename.lower().endswith(".pdf"))
        is_image = file.content_type and file.content_type.startswith("image/")
        
        if not (is_pdf or is_image):
            raise HTTPException(status_code=400, detail="Unsupported file type")
            
        print("Preparing high-res images for Vision AI...")
        content_for_ai = extract_content_with_vision(file_bytes, is_pdf)
        
        ocr_time = (time.time() - start_time) * 1000
        print(f"Visual preparation completed in {ocr_time:.0f}ms")
        
        # Send to AI
        print("Connecting to Vision AI Model...")
        ai_start_time = time.time()
        # Classification Step (if doc_type is auto)
        if doc_type == "auto":
            print("Auto-classifying document...")
            classify_prompt = (
                "Classify this document image into exactly one of these categories: "
                "invoice, passport, citizen_id, dbd. "
                "Return ONLY the category name in lowercase. "
                "If not sure, return invoice."
            )
            
            classify_completion = client.chat.completions.create(
                model=model,
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": classify_prompt},
                            *content_for_ai
                        ]
                    }
                ],
                temperature=0,
                max_tokens=20,
            )
            
            classified_type = classify_completion.choices[0].message.content.strip().lower()
            # Clean up response (remove punctuation, whitespace)
            classified_type = re.sub(r'[^a-z_]', '', classified_type)
            
            print(f"Document classified as: {classified_type}")
            
            # Map known types or fallback to invoice
            valid_types = ["invoice", "passport", "citizen_id", "dbd"]
            if classified_type in valid_types:
                doc_type = classified_type
            else:
                print(f"Unknown classification '{classified_type}', falling back to invoice")
                doc_type = "invoice"

        # Prompt configurations for different document types
        PROMPTS = {
            "invoice": {
                "system": (
                    "You are a strict Data Extraction AI. You must accurately extract invoice data from the provided images. "
                    "You must respond with ONLY valid JSON. Do not include any markdown formatting (like ```json), "
                    "do not include any conversational text, and do not include any <think> tags. "
                    "The document may be rotated 90 degrees. You must mentally rotate the image to read it upright. "
                    "Pay special attention to Table content which might appear vertical. Extract all line items accurately. "
                    "If a field is not found, use null or an empty string. "
                    "Table extraction is critical: capture every single line item."
                ),
                "user": (
                    "Extract the invoice details into this exact JSON structure:\n"
                    "{\n"
                    "  \"markdown\": \"(Generate a detailed markdown summary of the invoice here, including a table of items)\",\n"
                    "  \"json\": {\n"
                    "    \"invoiceNumber\": \"The invoice number\",\n"
                    "    \"date\": \"The invoice date\",\n"
                    "    \"vendor\": \"The vendor name (e.g. YOKOHAMA)\",\n"
                    "    \"total\": 0.0,\n"
                    "    \"currency\": \"USD, THB, etc.\",\n"
                    "    \"items\": [\n"
                    "      {\n"
                    "        \"description\": \"Item description\",\n"
                    "        \"quantity\": 0,\n"
                    "        \"unitPrice\": 0.0,\n"
                    "        \"total\": 0.0\n"
                    "      }\n"
                    "    ]\n"
                    "  }\n"
                    "}\n\n"
                    "IMPORTANT: \n"
                    "1. Found 'RAYONG' or similar location? That is likely part of the address, not the vendor.\n"
                    "2. Table items must be exact. Do not summarize.\n"
                    "3. Return ONLY the JSON."
                )
            },
            "passport": {
                "system": (
                    "You are a strict Data Extraction AI. You must accurately extract passport data from the provided images. "
                    "The document may be rotated. Detect orientation and extract text accordingly. "
                    "You must respond with ONLY valid JSON. Do not include any markdown formatting details, "
                    "do not include any conversational text. Use null if a field is not found."
                ),
                "user": (
                    "Extract the passport details into this exact JSON structure:\n"
                    "{\n"
                    "  \"markdown\": \"(Generate a summary of the passport details)\",\n"
                    "  \"json\": {\n"
                    "    \"passportNumber\": \"Passport Number\",\n"
                    "    \"surname\": \"Surname\",\n"
                    "    \"givenNames\": \"Given Names\",\n"
                    "    \"nationality\": \"Nationality (e.g. THAI)\",\n"
                    "    \"dateOfBirth\": \"Date of Birth (DD MMM YYYY)\",\n"
                    "    \"sex\": \"Sex (M/F)\",\n"
                    "    \"dateOfExpiry\": \"Date of Expiry (DD MMM YYYY)\",\n"
                    "    \"placeOfBirth\": \"Place of Birth\",\n"
                    "    \"mrz\": \"Full Machine Readable Zone (MRZ) text if visible\"\n"
                    "  }\n"
                    "}\n\n"
                    "Return ONLY the JSON."
                )
            },
            "citizen_id": {
                "system": (
                    "You are a strict Data Extraction AI. You must accurately extract Thai National ID Card details. "
                    "You are a strict Data Extraction AI. You must accurately extract Thai National ID Card details. "
                    "The card may contain Thai and English text. Extract both where applicable. "
                    "The document may be rotated. Detect orientation and extract text accordingly. "
                    "Respond ONLY with valid JSON."
                ),
                "user": (
                    "Extract the Citizen ID details into this exact JSON structure:\n"
                    "{\n"
                    "  \"markdown\": \"(Generate a summary of the ID card details)\",\n"
                    "  \"json\": {\n"
                    "    \"idNumber\": \"The 13-digit ID number\",\n"
                    "    \"nameThai\": \"Full Name in Thai\",\n"
                    "    \"nameEnglish\": \"Full Name in English\",\n"
                    "    \"dateOfBirth\": \"Date of Birth\",\n"
                    "    \"religion\": \"Religion\",\n"
                    "    \"address\": \"Address on card\",\n"
                    "    \"dateOfIssue\": \"Date of Issue\",\n"
                    "    \"dateOfExpiry\": \"Date of Expiry\"\n"
                    "  }\n"
                    "}\n\n"
                    "Return ONLY the JSON."
                )
            },
            "dbd": {
                "system": (
                    "You are a strict Data Extraction AI. You must accurately extract details from the Thai DBD (Department of Business Development) certificate. "
                    "The document may be rotated. Detect orientation and extract text accordingly. "
                    "Respond ONLY with valid JSON."
                ),
                "user": (
                    "Extract the DBD certificate details into this exact JSON structure:\n"
                    "{\n"
                    "  \"markdown\": \"(Generate a summary of the company registration details)\",\n"
                    "  \"json\": {\n"
                    "    \"registrationNumber\": \"Registration Number\",\n"
                    "    \"companyName\": \"Company Name (Thai)\",\n"
                    "    \"registrationDate\": \"Registration Date\",\n"
                    "    \"capital\": \"Registered Capital amount\",\n"
                    "    \"objectives\": \"Brief summary of objectives\",\n"
                    "    \"directors\": [\"List of directors names\"]\n"
                    "  }\n"
                    "}\n\n"
                    "Return ONLY the JSON."
                )
            }
        }

        # Optimized prompt for Spatial Reasoning and Table Extraction
        doc_type_key = doc_type if doc_type in PROMPTS else "invoice"
        prompts = PROMPTS[doc_type_key]
        
        system_prompt = prompts["system"]
        user_prompt = prompts["user"]

        chat_completion = client.chat.completions.create(
            model=model,
            messages=[
                {
                    "role": "system",
                    "content": system_prompt
                },
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": user_prompt},
                        *content_for_ai
                    ]
                }
            ],
            temperature=0,
            max_tokens=4096,
        )
        
        ai_time = (time.time() - ai_start_time) * 1000
        content = chat_completion.choices[0].message.content
        usage = chat_completion.usage
        print(f"AI response received in {ai_time:.0f}ms")
        
        if not content:
            raise HTTPException(status_code=500, detail="AI returned empty response")
        
        # Clean and parse JSON response
        clean_content = content.strip()
        clean_content = re.sub(r"<think>[\s\S]*?</think>", "", clean_content, flags=re.IGNORECASE).strip()
        
        if clean_content.startswith("```json"):
            clean_content = clean_content[7:]
        if clean_content.startswith("```"):
            clean_content = clean_content[3:]
        if clean_content.endswith("```"):
            clean_content = clean_content[:-3]
        clean_content = clean_content.strip()
        
        try:
            json_response = json.loads(clean_content)
        except json.JSONDecodeError:
            try:
                repaired = repair_json(clean_content)
                json_response = json.loads(repaired)
            except Exception:
                return {
                    "markdown": content,
                    "json": {},
                    "error": "JSON parse failure",
                    "stats": {
                        "ocrTime": round(ocr_time),
                        "aiTime": round(ai_time),
                        "totalTime": round((time.time() - start_time) * 1000),
                    }
                }
        
        return {
            **json_response,
            "stats": {
                "ocrTime": round(ocr_time),
                "aiTime": round(ai_time),
                "totalTime": round((time.time() - start_time) * 1000),
                "usage": {
                    "prompt_tokens": usage.prompt_tokens if usage else 0,
                    "completion_tokens": usage.completion_tokens if usage else 0,
                    "total_tokens": usage.total_tokens if usage else 0,
                } if usage else None
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"Critical error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "ok"}


if __name__ == "__main__":
    import uvicorn
    print("Starting Optimized Vision OCR Backend on http://localhost:8000")
    uvicorn.run(app, host="0.0.0.0", port=8000)
