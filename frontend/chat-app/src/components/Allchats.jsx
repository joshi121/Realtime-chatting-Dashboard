import React from 'react';

const AllChats = ({ conversations, currentUserId }) => {

    const formatTime = (dateString) => {
        if (!dateString) return '';
        const date = new Date(dateString);
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    return (
        /* FIXED: w-[300px] ko hata kar flex-1 kiya taaki poora space sahi se distribution ho aur horizontal scroll na aaye */
        <div className='flex-1 min-w-[300px] h-[480px] bg-white rounded-lg p-4 flex flex-col overflow-y-auto border border-blue-200'>
            {/* FIXED: Title ke upar w-full aur bg-white lagaya taaki chat bubble iske piche nikal jaye, upar overlap na ho */}
            <h2 className='text-sm font-semibold text-blue-800 border-b border-blue-200 pb-2 sticky top-0 bg-white z-[9999]'>
    All Conversations
</h2>

            {conversations.length === 0 ? (
                <p className='text-xs text-gray-400 text-center mt-4'>No conversation data found</p>
            ) : (
                conversations.map((msg) => {
                    const isSentByMe = msg.senderId?._id === currentUserId || msg.senderId === currentUserId;

                    return (
                        <div 
                            key={msg._id} 
                            className={`flex w-full ${isSentByMe ? 'justify-end' : 'justify-start'}`}
                        >
                            <div
                                className={`p-2 rounded text-xs border shadow-sm transition-all max-w-[85%] flex flex-col items-start ${
                                    isSentByMe
                                        ? 'bg-gray-100 border-gray-300'
                                        : 'bg-blue-100 border-blue-200'
                                }`}
                            >
                                <p className='font-bold text-blue-900'>
                                    {isSentByMe
                                        ? `To: ${msg.receiverId?.name || 'User'}`
                                        : `From: ${msg.senderId?.name || 'User'}`
                                    }
                                </p>

                                <p className='my-1 text-black font-medium break-words'>
                                    {msg.message}
                                </p>

                                <span className='text-[10px] text-gray-600 block text-right mt-1 w-full'>
                                    {formatTime(msg.createdAt)}
                                </span>
                            </div>
                        </div>
                    );
                })
            )}
        </div>
    );
};

export default AllChats;