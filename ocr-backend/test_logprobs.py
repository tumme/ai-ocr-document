from openai import OpenAI
import math

client = OpenAI(
    base_url="http://localhost:1234/v1",
    api_key="lm-studio",
)

def test_logprobs():
    print("Testing logprobs support...")
    try:
        completion = client.chat.completions.create(
            model="qwen/qwen3-vl-2b",
            messages=[
                {"role": "user", "content": "Hello, say 'confidence'."}
            ],
            logprobs=True,
            top_logprobs=1
        )
        
        choice = completion.choices[0]
        if hasattr(choice, 'logprobs') and choice.logprobs:
            print("✅ Logprobs returned!")
            for token_info in choice.logprobs.content[:3]: # Show first 3
                token = token_info.token
                logprob = token_info.logprob
                prob = math.exp(logprob)
                print(f"Token: '{token}', Logprob: {logprob:.4f}, Prob: {prob:.2%}")
        else:
            print("❌ Logprobs requested but not returned (field is None or missing).")
            
    except Exception as e:
        print(f"❌ Error: {e}")

if __name__ == "__main__":
    test_logprobs()
