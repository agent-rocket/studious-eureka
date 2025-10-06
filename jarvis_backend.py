"""
JARVIS AI Companion Backend
Multimodal AI with Groq, supporting text, images, audio, video, PDFs, and screen recording
"""

from fastapi import FastAPI, UploadFile, File, WebSocket, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List
import os
from groq import Groq
import base64
import mimetypes
from pathlib import Path
import json

# PDF and document processing
import PyPDF2
from docx import Document
import pytesseract
from PIL import Image

# Audio processing
import speech_recognition as sr
from pydub import AudioSegment

# Video processing
import cv2
import numpy as np

# Screen recording
from mss import mss
import io

app = FastAPI(title="JARVIS AI Companion API")

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize Groq client
client = Groq(api_key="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")

# Available models
MODELS = {
    "fast": "llama-3.3-70b-versatile",  # Fast general tasks
    "vision": "llama-3.2-90b-vision-preview",  # Image understanding
    "reasoning": "llama-3.3-70b-specdec"  # Complex reasoning
}

class ChatRequest(BaseModel):
    message: str
    model: str = "fast"
    context: Optional[List[dict]] = None

class ScreenCaptureRequest(BaseModel):
    monitor: int = 1
    region: Optional[dict] = None

# ====================
# TEXT PROCESSING
# ====================

@app.post("/api/chat")
async def chat(request: ChatRequest):
    """Handle text-based chat with Groq"""
    try:
        messages = request.context or []
        messages.append({"role": "user", "content": request.message})
        
        response = client.chat.completions.create(
            model=MODELS[request.model],
            messages=messages,
            temperature=0.7,
            max_tokens=2048
        )
        
        return {
            "response": response.choices[0].message.content,
            "model": request.model,
            "usage": {
                "prompt_tokens": response.usage.prompt_tokens,
                "completion_tokens": response.usage.completion_tokens
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ====================
# IMAGE PROCESSING
# ====================

@app.post("/api/analyze-image")
async def analyze_image(
    file: UploadFile = File(...),
    prompt: str = "Describe this image in detail"
):
    """Analyze images using Groq vision model"""
    try:
        # Read and encode image
        contents = await file.read()
        base64_image = base64.b64encode(contents).decode('utf-8')
        
        response = client.chat.completions.create(
            model=MODELS["vision"],
            messages=[
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": prompt},
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": f"data:image/jpeg;base64,{base64_image}"
                            }
                        }
                    ]
                }
            ]
        )
        
        return {
            "analysis": response.choices[0].message.content,
            "filename": file.filename
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ====================
# PDF PROCESSING
# ====================

@app.post("/api/process-pdf")
async def process_pdf(
    file: UploadFile = File(...),
    query: Optional[str] = None
):
    """Extract text from PDF and optionally query it"""
    try:
        contents = await file.read()
        
        # Extract text from PDF
        pdf_reader = PyPDF2.PdfReader(io.BytesIO(contents))
        text = ""
        for page in pdf_reader.pages:
            text += page.extract_text()
        
        if not query:
            return {"text": text, "pages": len(pdf_reader.pages)}
        
        # Query the PDF content
        response = client.chat.completions.create(
            model=MODELS["reasoning"],
            messages=[
                {
                    "role": "system",
                    "content": "You are analyzing a PDF document. Answer questions based on the content."
                },
                {
                    "role": "user",
                    "content": f"Document content:\n{text[:8000]}\n\nQuestion: {query}"
                }
            ]
        )
        
        return {
            "text": text,
            "pages": len(pdf_reader.pages),
            "answer": response.choices[0].message.content
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ====================
# DOCUMENT PROCESSING
# ====================

@app.post("/api/process-document")
async def process_document(
    file: UploadFile = File(...),
    query: Optional[str] = None
):
    """Process Word documents, text files, etc."""
    try:
        contents = await file.read()
        text = ""
        
        # Handle different document types
        if file.filename.endswith('.docx'):
            doc = Document(io.BytesIO(contents))
            text = "\n".join([para.text for para in doc.paragraphs])
        elif file.filename.endswith('.txt'):
            text = contents.decode('utf-8')
        else:
            raise HTTPException(status_code=400, detail="Unsupported document format")
        
        if not query:
            return {"text": text, "type": file.filename.split('.')[-1]}
        
        # Query the document
        response = client.chat.completions.create(
            model=MODELS["reasoning"],
            messages=[
                {
                    "role": "user",
                    "content": f"Document content:\n{text[:8000]}\n\nQuestion: {query}"
                }
            ]
        )
        
        return {
            "text": text,
            "answer": response.choices[0].message.content
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ====================
# AUDIO PROCESSING
# ====================

@app.post("/api/transcribe-audio")
async def transcribe_audio(file: UploadFile = File(...)):
    """Transcribe audio to text using speech recognition"""
    try:
        contents = await file.read()
        
        # Save temporarily
        temp_path = f"/tmp/{file.filename}"
        with open(temp_path, "wb") as f:
            f.write(contents)
        
        # Convert to WAV if needed
        if not file.filename.endswith('.wav'):
            audio = AudioSegment.from_file(temp_path)
            wav_path = temp_path.replace(Path(temp_path).suffix, '.wav')
            audio.export(wav_path, format='wav')
            temp_path = wav_path
        
        # Transcribe
        recognizer = sr.Recognizer()
        with sr.AudioFile(temp_path) as source:
            audio_data = recognizer.record(source)
            text = recognizer.recognize_google(audio_data)
        
        # Clean up
        os.remove(temp_path)
        
        return {"transcription": text, "filename": file.filename}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ====================
# VIDEO PROCESSING
# ====================

@app.post("/api/process-video")
async def process_video(
    file: UploadFile = File(...),
    frame_interval: int = 30
):
    """Extract frames from video and analyze"""
    try:
        contents = await file.read()
        
        # Save temporarily
        temp_path = f"/tmp/{file.filename}"
        with open(temp_path, "wb") as f:
            f.write(contents)
        
        # Extract frames
        cap = cv2.VideoCapture(temp_path)
        frame_count = 0
        frames_analyzed = []
        
        while cap.isOpened() and frame_count < 5:  # Limit to 5 frames
            ret, frame = cap.read()
            if not ret:
                break
            
            if frame_count % frame_interval == 0:
                # Convert frame to base64
                _, buffer = cv2.imencode('.jpg', frame)
                base64_frame = base64.b64encode(buffer).decode('utf-8')
                
                # Analyze frame
                response = client.chat.completions.create(
                    model=MODELS["vision"],
                    messages=[
                        {
                            "role": "user",
                            "content": [
                                {"type": "text", "text": "Describe what's happening in this frame"},
                                {
                                    "type": "image_url",
                                    "image_url": {"url": f"data:image/jpeg;base64,{base64_frame}"}
                                }
                            ]
                        }
                    ]
                )
                
                frames_analyzed.append({
                    "frame_number": frame_count,
                    "description": response.choices[0].message.content
                })
            
            frame_count += 1
        
        cap.release()
        os.remove(temp_path)
        
        return {
            "total_frames": frame_count,
            "analyzed_frames": frames_analyzed
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ====================
# SCREEN RECORDING
# ====================

@app.post("/api/capture-screen")
async def capture_screen(request: ScreenCaptureRequest):
    """Capture screenshot and analyze"""
    try:
        with mss() as sct:
            monitor = sct.monitors[request.monitor]
            screenshot = sct.grab(monitor)
            
            # Convert to image
            img = Image.frombytes('RGB', screenshot.size, screenshot.rgb)
            
            # Convert to base64
            buffer = io.BytesIO()
            img.save(buffer, format='PNG')
            base64_image = base64.b64encode(buffer.getvalue()).decode('utf-8')
            
            # Analyze with Groq
            response = client.chat.completions.create(
                model=MODELS["vision"],
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": "What do you see on this screen? Describe any important elements."},
                            {
                                "type": "image_url",
                                "image_url": {"url": f"data:image/png;base64,{base64_image}"}
                            }
                        ]
                    }
                ]
            )
            
            return {
                "analysis": response.choices[0].message.content,
                "screenshot": base64_image
            }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ====================
# WEBSOCKET FOR REAL-TIME
# ====================

@app.websocket("/ws/chat")
async def websocket_chat(websocket: WebSocket):
    """Real-time chat via WebSocket"""
    await websocket.accept()
    context = []
    
    try:
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            
            context.append({"role": "user", "content": message["content"]})
            
            response = client.chat.completions.create(
                model=MODELS[message.get("model", "fast")],
                messages=context,
                stream=True
            )
            
            full_response = ""
            for chunk in response:
                if chunk.choices[0].delta.content:
                    content = chunk.choices[0].delta.content
                    full_response += content
                    await websocket.send_json({"type": "chunk", "content": content})
            
            context.append({"role": "assistant", "content": full_response})
            await websocket.send_json({"type": "done"})
            
    except Exception as e:
        await websocket.send_json({"type": "error", "message": str(e)})
    finally:
        await websocket.close()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)