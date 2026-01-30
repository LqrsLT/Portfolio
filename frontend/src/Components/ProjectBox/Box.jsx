import { useRef, useState } from 'react'
import './Box.css'

export default function Box({data}){
    const [text, setText] = useState(data.short_description)
    const boxRef = useRef(null)
    const sidebarRef = useRef(null)

    function onMouseEnter() {
        setText(data.long_description)
    }

    function onMouseLeave() {
        setText(data.short_description)
    }

    function onMouseClick() {
        let box = boxRef.current

        let sidebar = sidebarRef.current
        sidebar.style.transform = 'translateX(0%)';
        sidebarActive = true;
    }

    return <>
        <div className="project-box" onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} ref={boxRef} onMouseDown={onMouseClick}>
            <h1 className="title">{ data.title }</h1>
            <p className="text">{ text }</p>
        </div>
        <Sidebar sidebarRef={sidebarRef} data={data}/>
    </>
}

function Sidebar({sidebarRef, data}) {
    function onMouseClick() {
        let sidebar = sidebarRef.current
        sidebar.style.transform = 'translateX(100%)';
    }

    return <>
        <div className="sidebar" ref={sidebarRef}>
            <button className="close-btn" onClick={onMouseClick}>✕</button>
                <h1>{ data.title }</h1>
                <p className="short"> { data.short_description } </p>
                <img src={ data.image_path } alt={ data.image_path } />
                <h2>explanation</h2>
                <p>{ data.long_description }</p>
                <div className="links">
                    {
                        data.links.map((link, i) => {
                            return <a href={link} key={i}>{link}</a>
                        })
                    }
                </div>
        </div>
    </>
}