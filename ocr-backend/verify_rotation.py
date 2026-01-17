
import pytesseract
from PIL import Image
import os
import sys

# User uploaded image path
IMAGE_PATH = "/Users/tummez/.gemini/antigravity/brain/10ecbbb5-55e6-481e-bd19-cba83d2fcf74/uploaded_image_1768108232477.png"

def check_rotation():
    if not os.path.exists(IMAGE_PATH):
        print(f"Error: Image not found at {IMAGE_PATH}")
        return

    try:
        img = Image.open(IMAGE_PATH)
        print(f"Original Image Size: {img.size}")
        
        # Run OSD (Orientation and Script Detection)
        try:
            osd = pytesseract.image_to_osd(img)
            print("OSD Result:")
            print(osd)
            
            # Parse rotation
            rotation = 0
            for line in osd.split('\n'):
                if line.startswith('Rotate:'):
                    rotation = int(line.split(':')[1].strip())
            
            print(f"Detected Rotation: {rotation}")
            
        except Exception as e:
            print(f"OSD Failed: {e}")
            
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    check_rotation()
