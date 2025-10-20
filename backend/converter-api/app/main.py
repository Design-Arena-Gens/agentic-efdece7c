from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
import psycopg
from PIL import Image
import pytesseract
from PyPDF2 import PdfReader
from docx import Document
from docx.shared import Inches
import io
import os
import tempfile
from pdf2image import convert_from_bytes
import uuid

app = FastAPI()

# Disable CORS. Do not remove this for full-stack development.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins
    allow_credentials=True,
    allow_methods=["*"],  # Allows all methods
    allow_headers=["*"],  # Allows all headers
)

converted_files = {}

@app.get("/healthz")
async def healthz():
    return {"status": "ok"}

@app.post("/api/convert")
async def convert_file(file: UploadFile = File(...)):
    try:
        contents = await file.read()
        file_extension = file.filename.split('.')[-1].lower() if '.' in file.filename else ''
        
        doc = Document()
        doc.add_heading('Converted Document', 0)
        
        if file_extension in ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'tiff']:
            image = Image.open(io.BytesIO(contents))
            
            with tempfile.NamedTemporaryFile(delete=False, suffix=f'.{file_extension}') as tmp_img:
                tmp_img.write(contents)
                tmp_img_path = tmp_img.name
            
            try:
                doc.add_picture(tmp_img_path, width=Inches(5))
            except Exception as e:
                doc.add_paragraph(f'[Image could not be embedded: {str(e)}]')
            finally:
                os.unlink(tmp_img_path)
            
            try:
                text = pytesseract.image_to_string(image)
                if text.strip():
                    doc.add_heading('Extracted Text (OCR)', level=1)
                    doc.add_paragraph(text)
            except Exception as e:
                doc.add_paragraph(f'[OCR extraction failed: {str(e)}]')
        
        elif file_extension == 'pdf':
            try:
                pdf_reader = PdfReader(io.BytesIO(contents))
                
                for page_num, page in enumerate(pdf_reader.pages, 1):
                    doc.add_heading(f'Page {page_num}', level=1)
                    text = page.extract_text()
                    if text.strip():
                        doc.add_paragraph(text)
                    else:
                        try:
                            images = convert_from_bytes(contents, first_page=page_num, last_page=page_num)
                            if images:
                                ocr_text = pytesseract.image_to_string(images[0])
                                if ocr_text.strip():
                                    doc.add_paragraph(ocr_text)
                                else:
                                    doc.add_paragraph('[No text found on this page]')
                        except Exception as e:
                            doc.add_paragraph(f'[Could not extract text from page: {str(e)}]')
            except Exception as e:
                raise HTTPException(status_code=400, detail=f"Error processing PDF: {str(e)}")
        
        else:
            raise HTTPException(status_code=400, detail=f"Unsupported file type: {file_extension}")
        
        file_id = str(uuid.uuid4())
        output_path = f"/tmp/{file_id}.docx"
        doc.save(output_path)
        
        converted_files[file_id] = {
            'path': output_path,
            'original_filename': file.filename
        }
        
        return {
            'success': True,
            'file_id': file_id,
            'message': 'File converted successfully'
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Conversion error: {str(e)}")

@app.get("/api/download/{file_id}")
async def download_file(file_id: str):
    if file_id not in converted_files:
        raise HTTPException(status_code=404, detail="File not found")
    
    file_info = converted_files[file_id]
    output_filename = file_info['original_filename'].rsplit('.', 1)[0] + '.docx'
    
    return FileResponse(
        path=file_info['path'],
        filename=output_filename,
        media_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    )

@app.get("/api/supported-formats")
async def supported_formats():
    return {
        'images': ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'tiff'],
        'documents': ['pdf']
    }
