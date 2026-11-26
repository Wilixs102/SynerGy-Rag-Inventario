"""Pruebas de límites de decodificación sin descargar ni cargar modelos."""
import io
import unittest
import wave
from services.voz.app import decode_limited, RATE


def wav(seconds):
    output = io.BytesIO()
    with wave.open(output, 'wb') as audio:
        audio.setnchannels(1)
        audio.setsampwidth(2)
        audio.setframerate(RATE)
        audio.writeframes(b'\x00\x00' * int(seconds * RATE))
    return output.getvalue()


class AudioTests(unittest.TestCase):
    def test_valid_audio(self):
        result = decode_limited(wav(1))
        self.assertEqual(result.size, RATE)
        self.assertTrue((result == 0).all())

    def test_too_short(self):
        with self.assertRaises(ValueError):
            decode_limited(wav(.1))

    def test_too_long(self):
        with self.assertRaises(ValueError):
            decode_limited(wav(31))

    def test_invalid(self):
        with self.assertRaises(Exception):
            decode_limited(b'not audio')


if __name__ == '__main__':
    unittest.main()
