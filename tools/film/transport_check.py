"""Small regressions for the two shot boundaries and the interior view."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
import numpy as np
from transport import opening, material, jets
from landing import bridges, crown, footprint, shot_weights


class Transport(unittest.TestCase):
    def test_guard_cell(self):
        v = np.zeros((4,8),'f')
        v[:,:3] = [[2,-11,3],[2,-11.1,3],[2,-11.1,3.1],[2,-11,3.1]]
        v[0,6] = 1
        faces = np.array([[0,1,2],[0,2,3]])
        for frame in (42,35):
            mesh = v.copy()
            stretch = v[:,6].copy()
            opening(mesh,faces,shot_weights(frame)[0],stretch)
            if frame==42:
                np.testing.assert_array_equal(mesh,v)
            else:
                self.assertLess(np.ptp(mesh[:,6]),.1)
                self.assertLess(np.ptp(stretch),.1)

    def test_contact_needs_a_connected_neck(self):
        v = np.zeros((6,8),'f')
        v[:,0] = [3,3.04,3,3,3.04,3]
        v[:,1] = -3.1
        v[:,2] = [2.4,2.4,2.44,2.6,2.6,2.64]
        v[3:,5] = -3
        faces = np.array([[0,1,2],[3,4,5],[2,3,4]])
        self.assertFalse(bridges(v,faces[:2],0,0))
        events = bridges(v,faces,0,0)
        self.assertIn(12,events)
        v[:,5] = 0
        self.assertFalse(bridges(v,faces,0,0))

    def test_local_clock(self):
        events = {12:(73,27,2.4,7),13:(76,27,2.4,7)}
        for f in (70,72,73,74,76,77):
            drops,labels = crown(events,f,24,0,6138,4800)
            for lane,(start,*_) in events.items():
                self.assertEqual(np.any(labels//4800==lane),f>start)
            self.assertTrue(np.all(drops[:,4]>0))
        v = np.zeros((2,8),'f')
        v[:,0],v[:,1],v[:,2] = 3.5,[-3.1,-3.35],2.42
        front = footprint(v,events,75,24,0)
        self.assertGreater(front[0],0)
        self.assertEqual(front[1],0)

    def test_ballistics_survive_window_shift(self):
        events = {16:(71,26,2.42,7)}
        a,ka = crown(events,75,23,1,10)
        b,kb = crown(events,76,24,0,10)
        keys,i,j = np.intersect1d(ka,kb,return_indices=True)
        self.assertGreater(len(keys),5000)
        expected = a[i,:3]+a[i,4:7]/24+[-1,-1,-4.905/24**2]
        np.testing.assert_allclose(b[j,:3],expected,atol=2e-6)
        np.testing.assert_allclose(b[j,6],a[i,6]-9.81/24,atol=2e-6)

    def test_mass_ramp_and_continuous_shot_weights(self):
        events = {17:(71,26,2.4,7)}
        def mass(f):
            p,_ = crown(events,f,24,0,6138)
            return np.sum((p[:,3]*shot_weights(f)[1])**3)
        m = np.array([mass(f) for f in range(70,81)])
        self.assertGreater(m[-1],0)
        self.assertLess(np.abs(np.diff(m)).max(),.26*m.max())
        for f in (40,42,69,71,72,75,79):
            np.testing.assert_allclose(shot_weights(f-.0001),shot_weights(f+.0001),atol=.0001)
            self.assertLess(abs(mass(f-.0001)-mass(f+.0001)),.0002*m.max())
        for f in range(42,70):
            self.assertEqual(shot_weights(f),(0,0))

    def test_label_follows_translation_across_window(self):
        meta = dict(r=3,seed=5,version=2,peel=1)
        with TemporaryDirectory() as name:
            root = Path(name)
            (root/'config.json').write_text(json.dumps(meta))
            p = np.array([[12,6,8]],'f')
            def chart(frame,delta,o,l):
                xyz = p+np.array(delta,'f')
                np.column_stack((xyz*3,np.zeros_like(p))).tofile(root/f'{frame}.raw')
                local = (xyz-[o+10,3,l])[:,[0,2,1]]*[1,-1,1]
                return material(local,root,frame,meta,o,l)
            a = chart(50,[0,0,0],0,0)
            b = chart(51,[.3,.14,.08],.333,.333)
            np.testing.assert_allclose(a,b,atol=1e-5)
            for u in (.25,.5,.75):
                point = p+u*np.array([.3,.14,.08])
                local = (point-[10,3,0])[:,[0,2,1]]*[1,-1,1]
                np.testing.assert_allclose(a,material(local,root,50+u,meta,0,0),atol=1e-5)

    def test_fractional_tracks(self):
        from retime import match,ticks
        a = np.zeros((2,8),'f')
        a[:,0] = [1,9]
        b = a[::-1].copy()
        b[:,0] += [-4,4]
        for tick,time in ticks(56,57,4):
            self.assertEqual(time,tick/4)
            points,ids = match(a,np.array([1,2]),b,np.array([2,1]),time-56)
            np.testing.assert_array_equal(points[ids.argsort(),0],[1+tick-224,9-tick+224])

    def test_rim_breakup(self):
        v = np.zeros((96,8),'f')
        v[:,2] = 4
        ids = np.arange(len(v))
        def emit(order):
            return jets(v,order,ids,np.ones(len(v)),6138,48)
        p = emit(ids)
        np.testing.assert_array_equal(p,emit(ids))
        self.assertGreater(np.std(np.diff(p[:32,2])),.02)
        self.assertGreater(np.percentile(p[:,3],95),8*np.median(p[:,3]))
        self.assertTrue(np.all(p[:,6]<0))


if __name__=='__main__':
    unittest.main()
