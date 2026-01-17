import httpx
import os
import sys

# Path to the uploaded image - using the one from user metadata
IMAGE_PATH = "/Users/tummez/.gemini/antigravity/brain/5f3b8d2a-e853-4ef1-8f91-e0f091604f50/uploaded_image_1768103399623.png"
API_URL = "http://localhost:8000/process"

def test_ocr():
    if not os.path.exists(IMAGE_PATH):
        print(f"Error: Image not found at {IMAGE_PATH}")
        return

    print(f"Testing OCR with image: {IMAGE_PATH}")
    
    files = {'file': ('test_invoice.png', open(IMAGE_PATH, 'rb'), 'image/png')}
    
    try:
        response = httpx.post(API_URL, files=files, timeout=120.0)
        
        if response.status_code == 200:
            print("Success! Response:")
            print(response.json())
        else:
            print(f"Failed with status {response.status_code}:")
            print(response.text)
            
    except Exception as e:
        print(f"Error occurred: {e}")

if __name__ == "__main__":
    test_ocr()
