import Box from '../../Components/IndexBox/Box'
import Navbar from '../../Components/Navbar/Navbar'
import Typing from '../../Components/Typing/Typing'
import './index.css'

export default function App() {
    return <section className="index">
        <Navbar/>
        <section>
            <Typing text={"Lars Tokkie"} id={"logo-text"}/>
        </section>
        {/* <Box data={boxData}/> */}
    </section>
}


const boxData = {
    "start": 2025,
    "end": 2026,
    "title": "Digitect",
    "explain": "Working at digitect",
    "languages": ["C--", "R"]
}