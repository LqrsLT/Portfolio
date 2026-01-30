import { useEffect, useRef, useState } from 'react'
import './Box.css'

export default function Boxes({ data }) {
    const getItemsForSection = (remainder) => 
    data.filter((_, index) => index % 3 === remainder);

    const [sidebar, setSidebar] = useState(null)
    const [activeBox, setActiveBox] = useState(null)

    useEffect(() => {
        if (!sidebar) {
            return
        }

        let element = sidebar.current
        element.style.transform = 'translateX(0%)';

        return () => {
            element.style.transform = 'translateX(100%)';
        };

    }, [sidebar])
    
    useEffect(()=> {
        if (!activeBox) {
            return
        }

        let element = activeBox.current
        element.classList.add('active')

        return () => {
            element.classList.remove('active')
        }

    }, [activeBox])

    return <section className='column-container'>
        <section className="column" id='1'>
            {getItemsForSection(0).map((item) => (
                <Box key={item.item} data={item} id={item.item} setSidebar={setSidebar} activeBox={activeBox} setActiveBox={setActiveBox}/>
            ))}
        </section>
        
        <section className="column" id='2'>
            {getItemsForSection(1).map((item) => (
                <Box key={item.item} data={item} id={item.item} setSidebar={setSidebar} activeBox={activeBox} setActiveBox={setActiveBox}/>
            ))}
        </section>
        
        <section className="column" id='3'>
            {getItemsForSection(2).map((item) => (
                <Box key={item.item} data={item} id={item.item} setSidebar={setSidebar} activeBox={activeBox} setActiveBox={setActiveBox}/>
            ))}
        </section>
    </section>
}

function Box({data, id, setSidebar, activeBox, setActiveBox}) {
    const sidebarRef = useRef(null)
    const boxRef = useRef(null)
    const shortDRef = useRef(null)
    const longDRef = useRef(null)

    useEffect(() => {
        if (activeBox !== boxRef) {
            onMouseLeave();
        }
    }, [activeBox]); 

    function onMouseEnter() {
        let shortText = shortDRef.current
        let longText = longDRef.current
        shortText.style.opacity = 0
        shortText.style.height = "0px"
        longText.style.opacity = 1
        longText.style.height = "fit-content"
    }

    function onMouseLeave() {
        let box = boxRef.current

        if (box.classList.contains('active')){
            return
        }

        let shortText = shortDRef.current
        let longText = longDRef.current

        longText.style.opacity = 0
        shortText.style.opacity = 1
        
        setTimeout(() => {
            longText.style.height = "0px"
            shortText.style.height = "fit-content"
        }, 400);

    }

    function onMouseClickOpen() {
        setSidebar(sidebarRef)
        setActiveBox(boxRef)
    }

    function onMouseClickClose() {
        setSidebar(null)
        setActiveBox(null)

        let box = boxRef.current
        box.classList.remove('active')
        onMouseLeave()
    }

    return <>
        <div className="project-box" ref={boxRef} key={id} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} onMouseDown={onMouseClickOpen}>
            <h1 className="title">{ data.title }</h1>
            <p className="short-description" ref={shortDRef}>{ data.short_description }</p>
            <p className="long-description" ref={longDRef}>{ data.long_description }</p>
        </div>
        <Sidebar sidebarRef={sidebarRef} data={data} onMouseClick={onMouseClickClose}/>
    </>
}

function Sidebar({sidebarRef, data, onMouseClick}) {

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