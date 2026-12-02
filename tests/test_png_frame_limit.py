"""Regression tests for removing only the per-PNG 1 MiB byte cap."""
import random
import struct
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import zlib
from triage.browser_loop import BrowserBlocked, StorageFull, RUN_BYTES, MANIFEST_BYTES, write_frame


def png(width=1280, height=900):
    def chunk(kind, value):
        return struct.pack('>I',len(value))+kind+value+struct.pack('>I',zlib.crc32(kind+value))
    pixels=random.Random(20261202).randbytes(width*height*3)
    scanlines=b''.join(b'\0'+pixels[y*width*3:(y+1)*width*3] for y in range(height))
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',width,height,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(scanlines))+chunk(b'IEND',b'')


class PNGFrameLimitTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.image=png()
        assert 1048576<len(cls.image)<10*1024*1024

    def test_valid_png_larger_than_one_mebibyte_is_saved_byte_for_byte(self):
        with tempfile.TemporaryDirectory() as directory:
            folder=Path(directory);name=write_frame(self.image,folder,0)
            self.assertEqual((folder/name).read_bytes(),self.image)
            self.assertEqual((folder/name).stat().st_mode&0o077,0)

    def test_large_png_round_trips_through_existing_recording_http_route(self):
        # Actual stdlib HTTP server, simulated browser fixture; no Grid/model use.
        from test_browser_loop import manager, finished, browser_dag
        from test_dag_server import backend, request
        from triage.browser_loop import save
        with manager() as (runs, _, _):
            record=finished(runs,runs.start(browser_dag(),'revision-1','browser-check',True,False))
            self.assertEqual(record['status'],'passed')
            folder=runs.root/record['id'];name=write_frame(self.image,folder,len(record['frames']))
            asset=f"/api/browser/runs/{record['id']}/{name}"
            record['frames'].append(asset);record['frameTimesMs'].append(record['frameTimesMs'][-1]+1);save(folder,record)
            with backend(browser_dag(),test_mode=True,recordings=runs.root) as (port,_,_):
                status,body=request(port,path=asset)
                self.assertEqual(status,200)
                self.assertEqual(body,self.image)

    def test_malformed_png_is_still_rejected_without_writing(self):
        for image in (None,b'',b'not a PNG'*5,b'\x89PNG\r\n\x1a\n'+b'\0'*16):
            with self.subTest(image=image),tempfile.TemporaryDirectory() as directory:
                folder=Path(directory)
                with self.assertRaises(BrowserBlocked):write_frame(image,folder,0)
                self.assertEqual(list(folder.iterdir()),[])

    def test_capture_dimensions_are_still_enforced(self):
        with tempfile.TemporaryDirectory() as directory:
            folder=Path(directory)
            with self.assertRaisesRegex(BrowserBlocked,'capture boundary'):write_frame(png(1281,1),folder,0)
            self.assertEqual(list(folder.iterdir()),[])

    def test_total_recording_budget_is_still_enforced_before_writing(self):
        with tempfile.TemporaryDirectory() as directory:
            folder=Path(directory);existing=folder/'keep.txt';existing.write_text('unchanged')
            used=RUN_BYTES-2*MANIFEST_BYTES-len(self.image)+1
            with patch('triage.browser_loop.folder_bytes',return_value=used),self.assertRaises(StorageFull):write_frame(self.image,folder,0)
            self.assertEqual(existing.read_text(),'unchanged')
            self.assertEqual(list(folder.iterdir()),[existing])

    def test_frame_count_budget_is_still_enforced(self):
        with tempfile.TemporaryDirectory() as directory:
            folder=Path(directory)
            with self.assertRaises(StorageFull):write_frame(self.image,folder,96)
            self.assertEqual(list(folder.iterdir()),[])


if __name__=='__main__':unittest.main()
