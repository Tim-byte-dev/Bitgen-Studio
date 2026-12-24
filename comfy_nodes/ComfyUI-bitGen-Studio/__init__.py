"""bitGen Studio's own nodes for ComfyUI (MIT, Tim Paul / Tiger Art). bitGen copies this folder into ComfyUI's custom_nodes."""
from . import h3_carry, h3_talk

NODE_CLASS_MAPPINGS = {**h3_carry.NODE_CLASS_MAPPINGS, **h3_talk.NODE_CLASS_MAPPINGS}
NODE_DISPLAY_NAME_MAPPINGS = {**h3_carry.NODE_DISPLAY_NAME_MAPPINGS, **h3_talk.NODE_DISPLAY_NAME_MAPPINGS}

__all__ = ["NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS"]
