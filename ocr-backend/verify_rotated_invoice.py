
import httpx
import os
import json

# User uploaded image path
IMAGE_PATH = "/Users/tummez/.gemini/antigravity/brain/10ecbbb5-55e6-481e-bd19-cba83d2fcf74/uploaded_image_1768108232477.png"
API_URL = "http://localhost:8000/process"

def test_rotated_invoice():
    if not os.path.exists(IMAGE_PATH):
        print(f"Error: Image not found at {IMAGE_PATH}")
        return

    print(f"Testing OCR with rotated image: {IMAGE_PATH}")
    
    files = {'file': ('rotated_invoice.png', open(IMAGE_PATH, 'rb'), 'image/png')}
    # Using "invoice" explicitly or "auto" - let's try "invoice" as user likely selected it or it defaulted.
    # Actually, let's try "auto" to doubly verify that too, or just "invoice" to be safe. "invoice" is safer for this specific test.
    data = {'doc_type': 'invoice'}
    
    try:
        response = httpx.post(API_URL, files=files, data=data, timeout=120.0)
        
        if response.status_code == 200:
            result = response.json()
            print("✅ Success! Response received.")
            
            # Simple check if meaningful data was extracted
            inv_num = result.get('json', {}).get('invoiceNumber')
            vendor = result.get('json', {}).get('vendor')
            items = result.get('json', {}).get('items', [])
            
            print(f"Vendor: {vendor}")
            print(f"Invoice #: {inv_num}")
            print(f"Items found: {len(items)}")
            
            if len(items) > 0 and vendor:
                print("✅ Extraction seems successful despite rotation.")
            else:
                print("⚠️ Extraction might be incomplete. Check VLM capabilities.")
                
        else:
            print(f"❌ Failed with status {response.status_code}:")
            print(response.text)
            
    except Exception as e:
        print(f"❌ Error occurred: {e}")

if __name__ == "__main__":
    test_rotated_invoice()
