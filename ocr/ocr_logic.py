import pytesseract
from PIL import Image

def tesseractBoundingBox(img_path):
    img = Image.open(img_path)
    d = pytesseract.image_to_data(img, output_type=pytesseract.Output.DICT)
    n_boxes = len(d['level'])

    results = []

    for i in range(n_boxes):
        text = d['text'][i]
        if str.isspace(text) or text == '':
            continue
        # (x, y, w, h) = (d['left'][i], d['top'][i], d['width'][i], d['height'][i])
        results.append((text, d['left'][i], d['top'][i], d['width'][i], d['height'][i]))

    return results

