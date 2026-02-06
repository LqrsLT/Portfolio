import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import Navbar from '../../Components/Navbar/Navbar'
import Box from '../../Components/ProjectBox/Box'
import './projects.css'

export default function App() {
    const { id } = useParams();
    const [boxesData, setBoxesData] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch('/api/projects')
            .then(r => r.json())
            .then(data => {
                setBoxesData(data);
                setLoading(false);
            })
            .catch(err => {
                console.error('Failed to fetch projects:', err);
                setLoading(false);
            });
    }, []);

    if (loading) {
        return <>
            <Navbar />
            <p style={{ textAlign: 'center', marginTop: '2rem' }}>Loading...</p>
        </>
    }

    return <>
        <Navbar />
        <Box data={boxesData} activeID={id} />
    </>
}