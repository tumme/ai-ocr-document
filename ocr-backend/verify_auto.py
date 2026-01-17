
import httpx
import io
from PIL import Image

API_URL = "http://localhost:8000/process"

def create_dummy_image():
    # Create a simple image that might be classified as something (mostly just noise/white here)
    # real classification tests would need real images, but this tests the flow
    img = Image.new('RGB', (100, 100), color = 'white')
    img_byte_arr = io.BytesIO()
    img.save(img_byte_arr, format='PNG')
    img_byte_arr.seek(0)
    return img_byte_arr

def test_auto():
    print(f"Testing doc_type='auto'...")
    img_bytes = create_dummy_image()
    files = {'file': ('dummy.png', img_bytes, 'image/png')}
    data = {'doc_type': 'auto'}
    
    try:
        response = httpx.post(API_URL, files=files, data=data, timeout=60.0)
        if response.status_code == 200:
            print(f"✅ Success for auto")
            # print(response.json())
        else:
            print(f"❌ Failed for auto: {response.status_code}")
            print(response.text)
    except Exception as e:
        print(f"❌ Error for auto: {e}")

if __name__ == "__main__":
    test_auto()
