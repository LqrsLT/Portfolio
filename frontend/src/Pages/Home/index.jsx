import Navbar from '../../Components/Navbar/Navbar'
import Typing from '../../Components/Typing/Typing'
import './index.css'

export default function App() {
    return <>
        <Navbar/>
        <Typing text={"Lars Tokkie"} id={"logo-text"}/>
    </>
}