import { useEffect, useRef, useState } from 'react'
import './Box.css'

export default function Boxes({ data, activeID}) {
    const getItemsForSection = (remainder) => 
    data.filter((_, index) => index % 4 === remainder);

    const [sidebar, setSidebar] = useState(null)
    const [activeBox, setActiveBox] = useState(null)
    const [active, setActive] = useState(activeID)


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
                <Box key={item.item} data={item} id={item.item} setSidebar={setSidebar} 
                   setActiveBox={setActiveBox} activeId={activeID} active={active} setActive={setActive}/>
            ))}
        </section>
        
        <section className="column" id='2'>
            {getItemsForSection(1).map((item) => (
                <Box key={item.item} data={item} id={item.item} setSidebar={setSidebar} 
                   setActiveBox={setActiveBox} activeId={activeID} active={active} setActive={setActive}/>
            ))}
        </section>
        
        <section className="column" id='3'>
            {getItemsForSection(2).map((item) => (
                <Box key={item.item} data={item} id={item.item} setSidebar={setSidebar} 
                   setActiveBox={setActiveBox} activeId={activeID} active={active} setActive={setActive}/>
            ))}
        </section>
        
        <section className="column" id='4'>
            {getItemsForSection(3).map((item) => (
                <Box key={item.item} data={item} id={item.item} setSidebar={setSidebar} 
                   setActiveBox={setActiveBox} activeId={activeID} active={active} setActive={setActive}/>
            ))}
        </section>
    </section>
}

function Box({data, id, setSidebar, setActiveBox, activeId, active, setActive}) {
    const sidebarRef = useRef(null)
    const boxRef = useRef(null)
    const longDescRef = useRef(null)
    const [descHeight, setDescHeight] = useState(0)
    const [descOpen, setDescOpen] = useState(false)

    function onMouseClickOpen() {
        setSidebar(sidebarRef)
        setActiveBox(boxRef)
        setActive(id)
    }

    function onMouseClickClose() {
        setSidebar(null)
        setActiveBox(null)

        let box = boxRef.current
        box.classList.remove('active')

        setDescOpen(false)
        setDescHeight(0)
        setActive(null)
    }

    useEffect(() => {
        if (!active) {
            return
        }

        if (id == active) {
            setSidebar(sidebarRef)
            setActiveBox(boxRef)
            
            setDescOpen(true)
            if (longDescRef.current) {
                setDescHeight(longDescRef.current.scrollHeight)
            }
        }

        return () => {
            if (active == id) {
                setDescOpen(false)
                setDescHeight(0)
            }
        }
    },[active])

    function handleMouseEnter() {
        setDescOpen(true)
        if (longDescRef.current) {
            setDescHeight(longDescRef.current.scrollHeight)
        }
    }
    function handleMouseLeave() {
        if (id == active) {
            return 
        }

        setDescOpen(false)
        setDescHeight(0)
    }

    useEffect(() => {
        if (descOpen && longDescRef.current) {
            setDescHeight(longDescRef.current.scrollHeight)
        }
    }, [descOpen, data.long_description])

    return <>
        <div className="project-box" ref={boxRef} key={id} onMouseDown={onMouseClickOpen}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
        >
            <h1 className="title">{ data.title }</h1>
            <p className="short-description" 
                style={{ 
                    opacity: descOpen ? 0 : 1, 
                    maxHeight: descOpen ? 0 : '4em' 
                    }}
                >{ data.short_description }
            </p>

            <p className="long-description" ref={longDescRef}
                style={{
                    opacity: descOpen ? 1 : 0,
                    maxHeight: descOpen ? descHeight : 0,
                }}
            >
                { data.long_description }
            </p>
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
                <img src={ data.image_path } alt={ data.alt_image } />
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