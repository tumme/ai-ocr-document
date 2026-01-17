import argparse
import json
import os
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Dict, Any, List

import httpx
from rapidfuzz.distance import Levenshtein

API_URL = "http://localhost:8000/process"

def load_labels(label_path: str) -> Dict[str, Any]:
    """
    Load ground truth labels from a JSON file.
    Expected format:
    {
        "filename.jpg": {
            "invoiceNumber": "INV-001",
            "total": 100.00,
            ...
        },
        ...
    }
    """
    if not os.path.exists(label_path):
        raise FileNotFoundError(f"Labels file not found: {label_path}")
    
    with open(label_path, 'r', encoding='utf-8') as f:
        return json.load(f)

def normalize_text(text: Any) -> str:
    """Normalize text for comparison (lower case, strip whitespace)."""
    if text is None:
        return ""
    return str(text).strip().lower()

def calculate_cer(reference: str, hypothesis: str) -> float:
    """Calculate Character Error Rate."""
    if not reference and not hypothesis:
        return 0.0
    if not reference:
        return 1.0
    
    dist = Levenshtein.distance(reference, hypothesis)
    return dist / len(reference)

def evaluate_image(image_path: str, ground_truth: Dict[str, Any], doc_type: str = "invoice") -> Dict[str, Any]:
    """Send image to API and compare with ground truth."""
    filename = os.path.basename(image_path)
    if not os.path.exists(image_path):
        return {"filename": filename, "error": "File not found"}

    print(f"Processing {filename}...")
    start_time = time.time()
    
    try:
        with open(image_path, "rb") as f:
            files = {"file": (filename, f, "image/png")} # Mimetype might need adjustment based on extension
            data = {"doc_type": doc_type}
            response = httpx.post(API_URL, files=files, data=data, timeout=60.0)
            
        if response.status_code != 200:
            return {"filename": filename, "error": f"API Error {response.status_code}"}
            
        result = response.json()
        predicted_json = result.get("json", {})
        
        # Calculate Metrics
        metrics = {}
        total_fields = 0
        correct_fields = 0
        
        # Field-level comparison
        field_details = {}
        
        for key, true_val in ground_truth.items():
            # Skip complex nested structures for simple flat metric (for now)
            if isinstance(true_val, (list, dict)):
                continue
                
            pred_val = predicted_json.get(key)
            
            norm_true = normalize_text(true_val)
            norm_pred = normalize_text(pred_val)
            
            is_match = norm_true == norm_pred
            cer = calculate_cer(norm_true, norm_pred)
            
            field_details[key] = {
                "true": true_val,
                "pred": pred_val,
                "match": is_match,
                "cer": cer
            }
            
            total_fields += 1
            if is_match:
                correct_fields += 1
                
        # Line Items Items Count Check (Specific to Invoices)
        if "items" in ground_truth:
            true_items = ground_truth.get("items", [])
            pred_items = predicted_json.get("items", [])
            field_details["item_count"] = {
                "true": len(true_items),
                "pred": len(pred_items),
                "match": len(true_items) == len(pred_items),
                "cer": 0.0
            }
            if len(true_items) == len(pred_items):
                # Optionally count this as a 'field' correct
                total_fields += 1
                correct_fields += 1
        
        accuracy = (correct_fields / total_fields) if total_fields > 0 else 0.0
        
        return {
            "filename": filename,
            "success": True,
            "accuracy": accuracy,
            "latency": (time.time() - start_time),
            "details": field_details
        }
        
    except Exception as e:
        return {"filename": filename, "error": str(e)}

def main():
    parser = argparse.ArgumentParser(description="Evaluate OCR Accuracy")
    parser.add_argument("--data_dir", required=True, help="Directory containing images")
    parser.add_argument("--labels", required=True, help="Path to labels.json")
    parser.add_argument("--concurrency", type=int, default=1, help="Concurrent requests")
    args = parser.parse_args()
    
    print(f"Loading labels from {args.labels}...")
    try:
        all_labels = load_labels(args.labels)
    except Exception as e:
        print(f"Failed to load labels: {e}")
        return

    # Find matching images
    tasks = []
    for filename, ground_truth in all_labels.items():
        image_path = os.path.join(args.data_dir, filename)
        if os.path.exists(image_path):
            tasks.append((image_path, ground_truth))
        else:
            print(f"Warning: Image {filename} not found in {args.data_dir}")

    print(f"Found {len(tasks)} images to evaluate.")
    
    results = []
    with ThreadPoolExecutor(max_workers=args.concurrency) as executor:
        future_to_file = {
            executor.submit(evaluate_image, img, gt): img 
            for img, gt in tasks
        }
        
        for future in as_completed(future_to_file):
            res = future.result()
            results.append(res)
            
    # Summary Report
    print("\n" + "="*50)
    print("EVALUATION REPORT")
    print("="*50)
    
    total_files = len(results)
    successful = len([r for r in results if r.get("success")])
    avg_accuracy = sum(r.get("accuracy", 0) for r in results if r.get("success")) / successful if successful else 0
    avg_latency = sum(r.get("latency", 0) for r in results if r.get("success")) / successful if successful else 0
    
    print(f"Total Files: {total_files}")
    print(f"Successful:  {successful}")
    print(f"Failed:      {total_files - successful}")
    print(f"Avg Accuracy:{avg_accuracy:.2%}")
    print(f"Avg Latency: {avg_latency:.2f}s")
    print("-" * 50)
    
    # Detailed Failures
    for r in results:
        if not r.get("success"):
            print(f"❌ {r['filename']}: {r.get('error')}")
        elif r.get("accuracy", 0) < 1.0:
            print(f"⚠️  {r['filename']} (Acc: {r['accuracy']:.2%})")
            for k, v in r['details'].items():
                if not v['match']:
                    print(f"   - {k}: Expected '{v['true']}', Got '{v['pred']}'")

if __name__ == "__main__":
    main()
