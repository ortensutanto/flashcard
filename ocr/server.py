from fastapi import FastAPI
from ocr_logic import tesseractBoundingBox

app = FastAPI()

@app.get("/")
async def root():
    results = tesseractBoundingBox("test.jpg")    
    return { "results": results }
