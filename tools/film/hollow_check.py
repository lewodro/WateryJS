"""Small geometry checks without a Blender installation."""
import unittest
import numpy as np
from hollow import corridor, fair_fringe


class HollowTest(unittest.TestCase):
    def test_shared_diagonal(self):
        # The centre ray hits the diagonal of each end cap.
        cap = np.array([[0,0,0],[0,1,0],[0,1,1],[0,0,1]],float)
        points = np.vstack([cap+[x,0,0] for x in (0,1,2,3)])
        faces = np.vstack([np.array([[0,1,2],[0,2,3]])+i for i in range(0,16,4)])
        for x,expected in [(1.5,1.5),(.99,1.17),(2.02,1.83)]:
            self.assertAlmostEqual(corridor(points,faces,x,.5,.5),expected)

    def test_dent(self):
        axis = np.arange(-5,6)*.05
        y,z = np.meshgrid(axis,axis)
        pts = np.zeros((y.size,8),dtype='f')
        pts[:,0] = 2
        pts[:,1] = y.ravel()-6
        pts[:,2] = z.ravel()+2.53
        pts[60,0] -= .08
        pts[:,3:] = np.arange(y.size)[:,None]
        i = np.arange(y.size).reshape(y.shape)[:-1,:-1].ravel()
        faces = np.vstack([np.stack((i,i+1,i+12),1),np.stack((i,i+12,i+11),1)])
        for view in ('outside','headland','tube'):
            data = pts.copy()
            fair_fringe(data,faces,view,14)
            self.assertGreater(data[60,0],1.98)
            if view == 'tube':
                np.testing.assert_array_equal(data[:,3:],pts[:,3:])
            else:
                np.testing.assert_array_equal(data[24],pts[24])


if __name__ == '__main__':
    unittest.main()
