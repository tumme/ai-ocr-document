## 📋 Overview

The goal is to move from a general-purpose Vision-Language Model (VLM) to one specialized in your specific document formats.

### Recommended Project Structure

I suggest keeping the training code in a **subfolder** of this project:

- `/ocr-backend` (Production)
- `/training` (Fine-tuning workspace)

This keeps your data and scripts organized without cluttering your production code.

---

The goal is to move from a general-purpose Vision-Language Model (VLM) to one specialized in your specific document formats, especially complex Thai documents.

- **Base Model**: [Qwen2-VL-2B-Instruct](https://huggingface.co/Qwen/Qwen2-VL-2B-Instruct) or **7B**.
- **Framework**: [Unsloth](https://github.com/unslothai/unsloth) (for 2x faster training and 70% less VRAM).
- **Target Format**: **GGUF** (for deployment in LM Studio).
- **Data Source**: [Hugging Face Datasets](https://huggingface.co/datasets) (Optional but highly recommended).

---

## 🛠 Preparation

### 1. Data Collection

#### Option A: Your Own Data

Collect ~100-200 samples of each document type.

- Ensure high resolution (at least 2x scale/300 DPI).

#### Option B: Hugging Face Datasets

You can download pre-labeled datasets:

- **Invoices**: `GokulRajaR/invoice-ocr-json`
- **Passports**: `Voxel51/synthetic_us_passports_easy`
- **IDs**: `UniqueData/ocr-text-detection-in-the-documents`

* Include edge cases: rotated images, blurry scans, and complex tables.

### 2. Dataset Format (JSONL)

Create a `dataset.jsonl` file where each line is a training example:

```json
{
  "messages": [
    {
      "role": "user",
      "content": [
        { "type": "image", "image": "images/invoice_001.png" },
        { "type": "text", "text": "Extract all fields from this invoice." }
      ]
    },
    {
      "role": "assistant",
      "content": "{\"invoiceNumber\": \"INV-123\", \"vendor\": \"YOKOHAMA\", \"total\": 1250.0}"
    }
  ]
}
```

---

## 🚀 Fine-tuning Workflow

### Step 1: Set up the Environment

- **Option A (NVIDIA/Cloud)**: Use a GPU with at least **24GB VRAM** (RTX 3090/4090) or an **A100/H100** on the cloud.
- **Option B (Apple Silicon)**: Use your **MacBook Pro M4 Pro**. The **Unified Memory** architecture is excellent for training.
  - Use **[MLX](https://github.com/ml-explore/mlx)** (Apple's native AI framework)
  - or **[Unsloth-MLX](https://github.com/unslothai/unsloth-mlx)** for a familiar interface.

### Step 2: Use Unsloth

1.  Open the [Unsloth Qwen2-VL Notebook](https://colab.research.google.com/github/unslothai/notebooks/blob/main/nb/Qwen2_VL.ipynb).
2.  Upload your `dataset.jsonl` and images.
3.  Configure LoRA parameters:
    - `r = 16`, `lora_alpha = 16`
    - `target_modules = ["q_proj", "k_proj", "v_proj", "o_proj"]`
4.  Run the training (usually takes 30-60 minutes for small datasets).

### Step 3: Export to GGUF

Once training is complete, use the Unsloth export function to save the model as a `GGUF` file (at `q4_k_m` or `q8_0` quantization).

---

## 🚢 Deployment

1.  **Move to LM Studio**: Place the `.gguf` file in your LM Studio models folder.
2.  **Update Backend**: Modify `ocr-backend/main.py` to point to your new model name:

```python
chat_completion = client.chat.completions.create(
    model="your-custom-model-name",
    messages=[...]
)
```

---

## 🧪 Verification

After deployment, test with:

- **Spatial Reasoning**: Check if rotated documents are read correctly.
- **Table Integrity**: Ensure all line items in complex tables are captured.
- **JSON Validity**: The model should now output perfect JSON without help from `repair_json`.
