import os
import json
from PIL import Image, ImageDraw, ImageFont

def create_sample_dataset():
    base_dir = "dataset"
    if not os.path.exists(base_dir):
        os.makedirs(base_dir)
        
    # 1. Create a dummy invoice image
    width, height = 800, 1000
    image = Image.new('RGB', (width, height), color='white')
    draw = ImageDraw.Draw(image)
    
    # Try to load a font, fallback to default
    try:
        font_large = ImageFont.truetype("Arial.ttf", 40)
        font_medium = ImageFont.truetype("Arial.ttf", 24)
    except IOError:
        font_large = ImageFont.load_default()
        font_medium = ImageFont.load_default()
    
    # Draw simple invoice content
    draw.text((300, 50), "INVOICE", fill="black", font=font_large)
    
    draw.text((50, 150), "Vendor: Generic Test Vendor", fill="black", font=font_medium)
    draw.text((50, 200), "Date: 2025-01-12", fill="black", font=font_medium)
    draw.text((50, 250), "Invoice #: INV-9999", fill="black", font=font_medium)
    
    draw.text((50, 350), "Description              Qty    Price    Total", fill="black", font=font_medium)
    draw.line((50, 380, 750, 380), fill="black", width=2)
    
    draw.text((50, 400), "Widget A                 2      50.00    100.00", fill="black", font=font_medium)
    draw.text((50, 450), "Service Fee              1      25.00    25.00", fill="black", font=font_medium)
    
    draw.line((50, 500, 750, 500), fill="black", width=2)
    draw.text((550, 520), "Total: $125.00", fill="black", font=font_large)
    
    img_path = os.path.join(base_dir, "sample_invoice.png")
    image.save(img_path)
    print(f"Created {img_path}")
    
    # 2. Create the labels.json
    labels = {
        "sample_invoice.png": {
            "vendor": "Generic Test Vendor",
            "date": "2025-01-12",
            "invoiceNumber": "INV-9999",
            "total": 125.00,
            "items": [
                {"description": "Widget A", "quantity": 2, "unitPrice": 50.00, "total": 100.00},
                {"description": "Service Fee", "quantity": 1, "unitPrice": 25.00, "total": 25.00}
            ]
        }
    }
    
    json_path = os.path.join(base_dir, "labels.json")
    with open(json_path, 'w') as f:
        json.dump(labels, f, indent=2)
        
    print(f"Created {json_path}")

if __name__ == "__main__":
    create_sample_dataset()
