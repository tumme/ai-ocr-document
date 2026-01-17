
import httpx
import io
from PIL import Image

API_URL = "http://localhost:8000/process"

def create_dummy_image():
    img = Image.new('RGB', (100, 100), color = 'white')
    img_byte_arr = io.BytesIO()
    img.save(img_byte_arr, format='PNG')
    img_byte_arr.seek(0)
    return img_byte_arr

def test_doctype(doc_type):
    print(f"Testing doc_type='{doc_type}'...")
    img_bytes = create_dummy_image()
    files = {'file': ('dummy.png', img_bytes, 'image/png')}
    data = {'doc_type': doc_type}
    
    try:
        response = httpx.post(API_URL, files=files, data=data, timeout=30.0)
        if response.status_code == 200:
            print(f"✅ Success for {doc_type}")
            # print(response.json())
        else:
            print(f"❌ Failed for {doc_type}: {response.status_code}")
            print(response.text)
    except Exception as e:
        print(f"❌ Error for {doc_type}: {e}")

if __name__ == "__main__":
    types = ["invoice", "passport", "citizen_id", "dbd", "unknown_type"]
    for t in types:
        test_doctype(t)
