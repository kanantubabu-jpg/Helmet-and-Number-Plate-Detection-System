import base64
import requests

def load_sample_image(path):
    with open(path, 'rb') as f:
        return base64.b64encode(f.read()).decode('utf-8')

if __name__ == '__main__':
    img = load_sample_image('sample.jpg')  # put a real image here for testing
    url = 'http://localhost:8001/detect'
    payload = {'image': img, 'detect_types': ['number_plate']}
    resp = requests.post(url, json=payload)
    print('status', resp.status_code)
    print(resp.json())
