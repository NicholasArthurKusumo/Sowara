# Adapter LoRA Sowara STT (lora_r16_k10_seed42)

Base model : openai/whisper-small
Checkpoint : checkpoint-800 (dipilih dengan WER ejaan val_synth terendah)
LoRA       : r=16, alpha=32, target=['q_proj', 'v_proj']

Cara memuat:

    from transformers import WhisperForConditionalGeneration, WhisperProcessor
    from peft import PeftModel
    base = WhisperForConditionalGeneration.from_pretrained("openai/whisper-small")
    model = PeftModel.from_pretrained(base, "<folder adapter ini>")
    model = model.merge_and_unload()   # opsional: gabung agar inferensi lebih cepat
    processor = WhisperProcessor.from_pretrained("<folder adapter ini>")
    ids = model.generate(input_features=..., language="id", task="transcribe", num_beams=1)
