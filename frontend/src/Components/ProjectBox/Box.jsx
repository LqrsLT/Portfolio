import { useEffect, useRef, useState } from 'react'
import './Box.css'

export default function Boxes({ data, activeID}) {
    const [sidebar, setSidebar] = useState(null)
    const [activeBox, setActiveBox] = useState(null)
    const [active, setActive] = useState(activeID)
    const [columns, setColumns] = useState(4)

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
    
    useEffect(() => {
        const updateColumns = () => {
            if (window.innerWidth <= 600) setColumns(1);
            else if (window.innerWidth <= 900) setColumns(2);
            else if (window.innerWidth <= 1200) setColumns(3);
            else setColumns(4);
        };

        updateColumns();
        
        window.addEventListener('resize', updateColumns);
        return () =>{ 
            window.removeEventListener('resize', updateColumns)
        }
    }, []);

    const columnData = Array.from({ length: columns }, () => []);
    data.forEach((item, index) => {
        columnData[index % columns].push(item);
    });

    return <> 
        <section className='masonry-container'>
            {
                columnData.map((colItems, colIndex) => {
                    return <div key={colIndex} className='masonry-column'>
                        {colItems.map((item) => {
                            return <Box 
                                key={item.item} 
                                data={item} 
                                id={item.item} 
                                setSidebar={setSidebar} 
                                setActiveBox={setActiveBox} 
                                activeId={activeID} 
                                active={active} 
                                setActive={setActive}
                            />
                        })}
                    </div>
                })
            }
        </section>
    </>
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
                            return <a href={link.adress} key={i} >
                                <i className="fa fa-external-link" aria-hidden="true" style={{marginRight: '6px'}}></i>
                                {link.link}
                            </a>
                        })
                    }

                    {
                        data.github.map((link, i) => {
                            return <a href={link.adress} key={i}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" 
                                    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" 
                                    data-lucide="github" className="lucide lucide-github side-icon">
                                    <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 
                                    2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"></path>
                                    <path d="M9 18c-4.51 2-5-2-7-2"></path>
                                </svg>
                                {link.link}
                            </a>
                        })
                    }

                </div>
        </div>
    </>
}